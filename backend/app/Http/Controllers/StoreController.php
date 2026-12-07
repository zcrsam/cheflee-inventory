<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Delivery;
use App\Models\Item;
use App\Models\StockCell;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StoreController extends Controller
{
    private function storeOrFail(string $store): string
    {
        abort_unless(isset(config('inventory.stores')[$store]), 404, 'Unknown store.');
        return $store;
    }

    // everything the frontend needs for one store: items, daily cell overrides, deliveries
    public function show(Request $request, string $store): JsonResponse
    {
        $store = $this->storeOrFail($store);

        $items = Item::where('store', $store)->orderBy('id')->get()->map(fn (Item $it) => [
            'id' => $it->id,
            'name' => $it->name,
            'sku' => $it->sku,
            'unit' => $it->unit,
            'hasBox' => $it->has_box,
            'cat' => $it->category,
            'price' => $it->price,
            'min' => $it->min_stock,
            'ppb' => $it->pieces_per_box,
            'open' => $it->opening_qty,
            'oy' => $it->opening_year,
            'om' => $it->opening_month,
            'binn' => $it->monthly_in ?? array_fill(0, 12, 0),
            'bout' => $it->monthly_out ?? array_fill(0, 12, 0),
        ]);

        // cells keyed "itemId|direction|year|month" -> 31 ints (same shape as the old `ov` map)
        $cells = [];
        foreach (StockCell::whereIn('item_id', $items->pluck('id'))->get() as $c) {
            $cells[$c->item_id.'|'.$c->direction.'|'.$c->year.'|'.$c->month] = array_map('intval', (array) $c->days);
        }

        $deliveries = Delivery::where('store', $store)->orderByDesc('delivery_date')->orderByDesc('id')->get()
            ->map(fn (Delivery $d) => [
                'id' => (string) $d->id,
                'date' => $d->delivery_date->format('Y-m-d'),
                'itemId' => $d->item_id,
                'itemName' => $d->item_name,
                'unit' => $d->unit,
                'quantity' => $d->quantity,
                'by' => $d->created_by_name,
                'byUser' => $d->creator?->username,
                'createdBy' => $d->created_by,
            ]);

        return response()->json(['store' => $store, 'items' => $items, 'cells' => $cells, 'deliveries' => $deliveries]);
    }

    // save one daily grid (31 ints) for item/year/month/direction
    public function putCell(Request $request, string $store): JsonResponse
    {
        $store = $this->storeOrFail($store);
        $data = $request->validate([
            'item_id' => 'required|integer',
            'year' => 'required|integer|min:2020|max:2100',
            'month' => 'required|integer|min:0|max:11',
            'direction' => 'required|in:in,out',
            'days' => 'required|array|size:31',
            'days.*' => 'integer|min:0|max:1000000',
        ]);

        $item = Item::where('store', $store)->findOrFail($data['item_id']);
        $user = $request->user();
        $today = now();

        $existing = StockCell::where('item_id', $item->id)->where('year', $data['year'])
            ->where('month', $data['month'])->where('direction', $data['direction'])->first();
        $oldDays = $existing?->days ?? \App\Services\StockMath::seed($item, $data['direction'], $data['year'], $data['month']);
        $oldDays = array_map('intval', (array) $oldDays);

        // cashier guard: every changed day must be today
        if (!$user->isAdmin()) {
            for ($d = 0; $d < 31; $d++) {
                if (($oldDays[$d] ?? 0) !== $data['days'][$d] && !($data['year'] === $today->year && $data['month'] === $today->month - 1 && $d + 1 === $today->day)) {
                    return response()->json(['error' => 'Cashiers can only edit today\'s column.'], 403);
                }
            }
        }

        // running-balance check across all months/years
        $cells = \App\Services\StockMath::cellMap($item);
        $cells[$data['year'].'|'.$data['month'].'|'.$data['direction']] = array_map('intval', $data['days']);
        if ($bad = \App\Services\StockMath::minBal($item, $cells)) {
            return response()->json(['error' => sprintf('Not enough stock for "%s" on %s. Add stock in first, or enter a smaller number.', $item->name, \Carbon\Carbon::create($bad[0], $bad[1] + 1, $bad[2])->format('M Y, j')), 'balance' => $bad], 422);
        }

        DB::transaction(function () use ($existing, $item, $data, $oldDays, $user) {
            StockCell::updateOrCreate(
                ['item_id' => $item->id, 'year' => $data['year'], 'month' => $data['month'], 'direction' => $data['direction']],
                ['days' => array_map('intval', $data['days'])]
            );
            // one activity row per changed day
            for ($d = 0; $d < 31; $d++) {
                $before = $oldDays[$d] ?? 0; $after = $data['days'][$d];
                if ($before === $after) continue;
                ActivityLog::create([
                    'actor_id' => $user->id, 'actor_username' => $user->username, 'actor_name' => $user->name,
                    'actor_role' => $user->role, 'action' => 'stock_entry_updated', 'store_key' => $item->store,
                    'item_id' => (string) $item->id, 'item_name' => $item->name, 'item_unit' => $item->unit ?: 'pc',
                    'entry_type' => $data['direction'], 'quantity_before' => $before, 'quantity_after' => $after,
                    'activity_date' => sprintf('%04d-%02d-%02d', $data['year'], $data['month'] + 1, $d + 1),
                ]);
            }
        });

        return response()->json(['ok' => true]);
    }
}
