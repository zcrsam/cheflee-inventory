<?php

namespace App\Http\Controllers;

use App\Models\Delivery;
use App\Models\Item;
use App\Models\StockCell;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class BackupController extends Controller
{
    private function admin(Request $request)
    {
        abort_unless($request->user()->isAdmin(), 403, 'Only an admin can manage backups.');
    }

    // Full inventory export: every store's items, daily cells and deliveries.
    public function index(Request $request): JsonResponse
    {
        $this->admin($request);

        $stores = [];
        foreach (array_keys(config('inventory.stores')) as $key) {
            $itemIds = Item::where('store', $key)->select('id');
            $stores[$key] = [
                'items' => Item::where('store', $key)->orderBy('id')->get(),
                'cells' => StockCell::whereIn('item_id', $itemIds)->orderBy('id')->get()
                    ->map(fn (StockCell $c) => [
                        'item_id' => $c->item_id, 'year' => $c->year, 'month' => $c->month,
                        'direction' => $c->direction, 'days' => $c->days,
                    ]),
                'deliveries' => Delivery::where('store', $key)->orderBy('id')->get()
                    ->map(fn (Delivery $d) => [
                        'item_id' => $d->item_id, 'item_name' => $d->item_name, 'unit' => $d->unit,
                        'delivery_date' => $d->delivery_date->format('Y-m-d'), 'quantity' => $d->quantity,
                        'created_by' => $d->created_by, 'created_by_name' => $d->created_by_name,
                    ]),
            ];
        }

        return response()->json([
            'app' => 'lkg-inventory',
            'version' => 1,
            'created' => now()->toIso8601String(),
            'stores' => $stores,
        ]);
    }

    // Replace ALL inventory data with the contents of a backup file.
    public function restore(Request $request): JsonResponse
    {
        $this->admin($request);
        $data = $request->validate([
            'app' => 'required|in:lkg-inventory,walk-in-inventory',
            'stores' => 'required|array',
        ]);

        DB::transaction(function () use ($data) {
            StockCell::query()->delete();
            Delivery::query()->delete();
            Item::query()->delete();

            $now = now();
            $userIds = User::pluck('id')->all();

            foreach ($data['stores'] as $store => $pack) {
                if (!isset(config('inventory.stores')[$store])) continue;

                foreach ($pack['items'] ?? [] as $raw) {
                    $item = new Item();
                    $item->forceFill([
                        'id' => $raw['id'] ?? null,
                        'store' => $store,
                        'name' => $raw['name'] ?? '', 'sku' => $raw['sku'] ?? '',
                        'unit' => $raw['unit'] ?? 'pc',
                        'has_box' => $raw['has_box'] ?? $raw['hasBox'] ?? true,
                        'category' => $raw['category'] ?? $raw['cat'] ?? '',
                        'price' => $raw['price'] ?? 0,
                        'min_stock' => $raw['min_stock'] ?? $raw['min'] ?? 0,
                        'pieces_per_box' => $raw['pieces_per_box'] ?? $raw['ppb'] ?? 1,
                        'opening_qty' => $raw['opening_qty'] ?? $raw['open'] ?? 0,
                        'opening_year' => $raw['opening_year'] ?? $raw['oy'] ?? 2026,
                        'opening_month' => $raw['opening_month'] ?? $raw['om'] ?? 0,
                        'monthly_in' => $raw['monthly_in'] ?? $raw['binn'] ?? null,
                        'monthly_out' => $raw['monthly_out'] ?? $raw['bout'] ?? null,
                        'created_at' => $now, 'updated_at' => $now,
                    ])->save();
                }

                foreach ($pack['cells'] ?? [] as $c) {
                    StockCell::create([
                        'item_id' => $c['item_id'], 'year' => $c['year'], 'month' => $c['month'],
                        'direction' => $c['direction'], 'days' => $c['days'],
                    ]);
                }

                foreach ($pack['deliveries'] ?? [] as $d) {
                    Delivery::create([
                        'store' => $store, 'item_id' => $d['item_id'] ?? null,
                        'item_name' => $d['item_name'], 'unit' => $d['unit'] ?? 'pc',
                        'delivery_date' => $d['delivery_date'] ?? $d['date'],
                        'quantity' => $d['quantity'],
                        'created_by' => in_array($d['created_by'] ?? null, $userIds, true) ? $d['created_by'] : null,
                        'created_by_name' => $d['created_by_name'] ?? $d['by'] ?? null,
                    ]);
                }
            }

            // Keep auto-increment ahead of restored ids (MySQL only; SQLite rowids self-adjust).
            $max = (int) Item::max('id');
            if ($max > 0 && DB::getDriverName() === 'mysql') {
                DB::statement('ALTER TABLE items AUTO_INCREMENT = '.($max + 1));
            }
        });

        return response()->json(['ok' => true]);
    }
}
