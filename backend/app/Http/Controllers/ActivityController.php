<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ActivityController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->isAdmin(), 403, 'Only an admin can view the activity log.');
        $rows = ActivityLog::orderByDesc('created_at')->orderByDesc('id')->limit(200)->get()
            ->map(fn (ActivityLog $l) => [
                'actor_username' => $l->actor_username, 'actor_name' => $l->actor_name, 'actor_role' => $l->actor_role,
                'action' => $l->action, 'store_key' => $l->store_key, 'item_id' => $l->item_id,
                'item_name' => $l->item_name, 'item_unit' => $l->item_unit, 'entry_type' => $l->entry_type,
                'quantity_before' => $l->quantity_before, 'quantity_after' => $l->quantity_after,
                'activity_date' => $l->activity_date?->format('Y-m-d'), 'details' => $l->details,
                'created_at' => $l->created_at?->toIso8601String(),
            ]);
        return response()->json($rows);
    }
}
