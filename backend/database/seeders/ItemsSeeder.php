<?php

namespace Database\Seeders;

use App\Models\Item;
use Illuminate\Database\Seeder;

// Imports the catalog extracted from the original app (tools/extract-items.mjs).
// Idempotent: skips stores that already have items.
class ItemsSeeder extends Seeder
{
    public function run(): void
    {
        $path = database_path('seeders/data/items.json');
        if (!is_file($path)) return;

        $data = json_decode(file_get_contents($path), true);
        if (!is_array($data)) return;

        // items.id is a global PK but the catalog numbers items per store — offset them.
        $nextId = ((int) Item::max('id')) + 1;
        foreach ($data as $store => $items) {
            if (Item::where('store', $store)->exists()) continue;

            $now = now();
            $rows = [];
            foreach ($items as $it) {
                $rows[] = [
                    'id' => $nextId++,
                    'store' => $store,
                    'name' => $it['name'], 'sku' => $it['sku'],
                    'unit' => $it['unit'] ?? 'pc', 'has_box' => $it['has_box'] ?? true,
                    'category' => $it['category'] ?? '', 'price' => $it['price'] ?? 0,
                    'min_stock' => $it['min_stock'] ?? 0, 'pieces_per_box' => $it['pieces_per_box'] ?? 1,
                    'opening_qty' => $it['opening_qty'] ?? 0,
                    'opening_year' => $it['opening_year'] ?? 2026, 'opening_month' => $it['opening_month'] ?? 0,
                    'monthly_in' => json_encode($it['monthly_in'] ?? array_fill(0, 12, 0)),
                    'monthly_out' => json_encode($it['monthly_out'] ?? array_fill(0, 12, 0)),
                    'created_at' => $now, 'updated_at' => $now,
                ];
            }
            Item::insert($rows);
        }
    }
}
