<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ActivityLog extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'actor_id', 'actor_username', 'actor_name', 'actor_role', 'action', 'store_key',
        'item_id', 'item_name', 'item_unit', 'entry_type',
        'quantity_before', 'quantity_after', 'activity_date', 'details',
    ];

    protected function casts(): array
    {
        return ['activity_date' => 'date:Y-m-d', 'created_at' => 'datetime'];
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
