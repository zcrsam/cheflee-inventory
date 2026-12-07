<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Item;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ItemController extends Controller
{
    private function admin(Request $request)
    {
        abort_unless($request->user()->isAdmin(), 403, 'Only an admin can manage items.');
    }

    public function store(Request $request): JsonResponse
    {
        $this->admin($request);
        $data = $request->validate([
            'store' => 'required|string',
            'name' => 'required|string|max:255',
            'sku' => 'required|string|max:255',
            'unit' => 'nullable|string|max:50',
            'cat' => 'required|string|max:255',
            'price' => 'nullable|numeric|min:0',
            'min' => 'nullable|integer|min:0',
            'ppb' => 'nullable|integer|min:1',
            'open' => 'nullable|integer|min:0',
        ]);
        abort_unless(isset(config('inventory.stores')[$data['store']]), 422, 'Unknown store.');

        $exists = Item::where('store', $data['store'])->whereRaw('LOWER(sku) = ?', [mb_strtolower(trim($data['sku']))])->exists();
        if ($exists) return response()->json(['error' => 'That SKU is already used.'], 422);

        $now = now();
        $item = Item::create([
            'store' => $data['store'],
            'name' => $data['name'], 'sku' => $data['sku'],
            'unit' => $data['unit'] ?: 'pc', 'has_box' => true,
            'category' => $data['cat'], 'price' => $data['price'] ?? 0,
            'min_stock' => $data['min'] ?? 0, 'pieces_per_box' => $data['ppb'] ?? 1,
            'opening_qty' => $data['open'] ?? 0,
            'opening_year' => max(2026, $now->year), 'opening_month' => $now->month - 1,
            'monthly_in' => array_fill(0, 12, 0), 'monthly_out' => array_fill(0, 12, 0),
        ]);

        $u = $request->user();
        ActivityLog::create([
            'actor_id' => $u->id, 'actor_username' => $u->username, 'actor_name' => $u->name, 'actor_role' => $u->role,
            'action' => 'item_added', 'store_key' => $item->store, 'item_id' => (string) $item->id,
            'item_name' => $item->name, 'item_unit' => $item->unit, 'quantity_before' => 0,
            'quantity_after' => $item->opening_qty, 'activity_date' => $now->format('Y-m-d'),
        ]);

        return response()->json(['item' => ['id' => $item->id]], 201);
    }

    public function destroy(Request $request, Item $item): JsonResponse
    {
        $this->admin($request);
        $u = $request->user();
        ActivityLog::create([
            'actor_id' => $u->id, 'actor_username' => $u->username, 'actor_name' => $u->name, 'actor_role' => $u->role,
            'action' => 'item_removed', 'store_key' => $item->store, 'item_id' => (string) $item->id,
            'item_name' => $item->name, 'item_unit' => $item->unit, 'activity_date' => now()->format('Y-m-d'),
        ]);
        $item->delete();
        return response()->json(['ok' => true]);
    }
}
