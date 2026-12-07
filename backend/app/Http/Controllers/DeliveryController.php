<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Delivery;
use App\Models\Item;
use App\Models\StockCell;
use App\Services\StockMath;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DeliveryController extends Controller
{
    private function adjustCell(Item $item, string $direction, int $y, int $m, int $d, int $delta): void
    {
        $cell = StockCell::where('item_id', $item->id)->where('year', $y)->where('month', $m)
            ->where('direction', $direction)->first();
        $days = $cell?->days
            ? array_map('intval', (array) $cell->days)
            : StockMath::seed($item, $direction, $y, $m);
        $days = array_pad(array_slice($days, 0, 31), 31, 0);
        $days[$d - 1] = max(0, ($days[$d - 1] ?? 0) + $delta);
        StockCell::updateOrCreate(
            ['item_id' => $item->id, 'year' => $y, 'month' => $m, 'direction' => $direction],
            ['days' => $days]
        );
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'store' => 'required|string',
            'item_id' => 'required|integer',
            'quantity' => 'required|integer|min:1',
            'date' => 'required|date_format:Y-m-d',
        ]);
        abort_unless(isset(config('inventory.stores')[$data['store']]), 422, 'Unknown store.');
        if ($data['date'] !== now()->format('Y-m-d')) {
            return response()->json(['error' => 'Deliveries can only be recorded for today.'], 422);
        }

        $item = Item::where('store', $data['store'])->findOrFail($data['item_id']);
        $u = $request->user();
        $d = Carbon::parse($data['date']);
        $y = $d->year; $m = $d->month - 1; $day = $d->day;

        DB::transaction(function () use ($item, $data, $u, $y, $m, $day, &$d) {
            $this->adjustCell($item, 'in', $y, $m, $day, $data['quantity']);
            $d = Delivery::create([
                'store' => $data['store'], 'item_id' => $item->id, 'item_name' => $item->name,
                'unit' => $item->unit ?: 'pc', 'delivery_date' => $data['date'], 'quantity' => $data['quantity'],
                'created_by' => $u->id, 'created_by_name' => $u->name,
            ]);
            ActivityLog::create([
                'actor_id' => $u->id, 'actor_username' => $u->username, 'actor_name' => $u->name, 'actor_role' => $u->role,
                'action' => 'delivery_added', 'store_key' => $item->store, 'item_id' => (string) $item->id,
                'item_name' => $item->name, 'item_unit' => $item->unit ?: 'pc', 'entry_type' => 'in',
                'quantity_before' => 0, 'quantity_after' => $data['quantity'], 'activity_date' => $data['date'],
            ]);
        });

        return response()->json(['delivery' => $this->present($d->fresh('creator'))], 201);
    }

    public function update(Request $request, Delivery $delivery): JsonResponse
    {
        $u = $request->user();
        abort_unless($u->isAdmin() || $delivery->created_by === $u->id, 403, 'You are not allowed to edit this delivery.');

        $data = $request->validate([
            'item_id' => 'required|integer',
            'quantity' => 'required|integer|min:1',
        ]);
        $store = $delivery->store;
        $newItem = Item::where('store', $store)->findOrFail($data['item_id']);
        $oldItem = $delivery->item_id ? Item::find($delivery->item_id) : null;
        $d = $delivery->delivery_date;
        $y = $d->year; $m = $d->month - 1; $day = $d->day;
        $oldQty = $delivery->quantity;
        $newQty = $data['quantity'];
        $sameItem = $oldItem && $oldItem->id === $newItem->id;
        $itemChanged = $oldItem && !$sameItem ? $oldItem->name.' → '.$newItem->name : null;

        DB::transaction(function () use ($delivery, $oldItem, $newItem, $sameItem, $oldQty, $newQty, $y, $m, $day, $u, $itemChanged) {
            if ($sameItem) {
                $this->adjustCell($newItem, 'in', $y, $m, $day, $newQty - $oldQty);
            } else {
                if ($oldItem) $this->adjustCell($oldItem, 'in', $y, $m, $day, -$oldQty);
                $this->adjustCell($newItem, 'in', $y, $m, $day, $newQty);
            }
            $delivery->update(['item_id' => $newItem->id, 'item_name' => $newItem->name, 'unit' => $newItem->unit ?: 'pc', 'quantity' => $newQty]);
            ActivityLog::create([
                'actor_id' => $u->id, 'actor_username' => $u->username, 'actor_name' => $u->name, 'actor_role' => $u->role,
                'action' => 'delivery_edited', 'store_key' => $delivery->store,
                'item_id' => (string) $newItem->id, 'item_name' => $newItem->name, 'item_unit' => $newItem->unit ?: 'pc',
                'entry_type' => 'in', 'quantity_before' => $oldQty, 'quantity_after' => $newQty,
                'activity_date' => $delivery->delivery_date->format('Y-m-d'), 'details' => $itemChanged,
            ]);
        });

        return response()->json(['delivery' => $this->present($delivery->fresh('creator'))]);
    }

    public function destroy(Request $request, Delivery $delivery): JsonResponse
    {
        $u = $request->user();
        abort_unless($u->isAdmin() || $delivery->created_by === $u->id, 403, 'You are not allowed to delete this delivery.');

        DB::transaction(function () use ($delivery, $u) {
            $item = $delivery->item_id ? Item::find($delivery->item_id) : null;
            $d = $delivery->delivery_date;
            if ($item) {
                $cell = StockCell::where('item_id', $item->id)->where('year', $d->year)->where('month', $d->month - 1)
                    ->where('direction', 'in')->first();
                $days = $cell ? array_map('intval', (array) $cell->days) : StockMath::seed($item, 'in', $d->year, $d->month - 1);
                if (($days[$d->day - 1] ?? 0) < $delivery->quantity) {
                    abort(422, 'The stock-in total no longer matches this delivery. Ask an admin to review it.');
                }
                $days[$d->day - 1] -= $delivery->quantity;
                StockCell::updateOrCreate(
                    ['item_id' => $item->id, 'year' => $d->year, 'month' => $d->month - 1, 'direction' => 'in'],
                    ['days' => $days]
                );
            }
            ActivityLog::create([
                'actor_id' => $u->id, 'actor_username' => $u->username, 'actor_name' => $u->name, 'actor_role' => $u->role,
                'action' => 'delivery_deleted', 'store_key' => $delivery->store,
                'item_id' => $delivery->item_id ? (string) $delivery->item_id : null,
                'item_name' => $delivery->item_name, 'item_unit' => $delivery->unit, 'entry_type' => 'in',
                'quantity_before' => $delivery->quantity, 'quantity_after' => 0,
                'activity_date' => $delivery->delivery_date->format('Y-m-d'),
            ]);
            $delivery->delete();
        });

        return response()->json(['ok' => true]);
    }

    private function present(Delivery $d): array
    {
        return [
            'id' => (string) $d->id, 'date' => $d->delivery_date->format('Y-m-d'),
            'itemId' => $d->item_id, 'itemName' => $d->item_name, 'unit' => $d->unit,
            'quantity' => $d->quantity, 'by' => $d->created_by_name,
            'byUser' => $d->creator?->username, 'createdBy' => $d->created_by,
        ];
    }
}
