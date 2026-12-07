<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Item extends Model
{
    protected $fillable = [
        'store', 'name', 'sku', 'unit', 'has_box', 'category', 'price',
        'min_stock', 'pieces_per_box', 'opening_qty', 'opening_year', 'opening_month',
        'monthly_in', 'monthly_out',
    ];

    protected function casts(): array
    {
        return [
            'has_box' => 'boolean',
            'price' => 'float',
            'monthly_in' => 'array',
            'monthly_out' => 'array',
        ];
    }

    public function cells(): HasMany
    {
        return $this->hasMany(StockCell::class);
    }

    public function deliveries(): HasMany
    {
        return $this->hasMany(Delivery::class);
    }
}
