<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Delivery extends Model
{
    protected $fillable = ['store', 'item_id', 'item_name', 'unit', 'delivery_date', 'quantity', 'created_by', 'created_by_name'];

    protected function casts(): array
    {
        return ['delivery_date' => 'date:Y-m-d', 'quantity' => 'integer'];
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(Item::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
