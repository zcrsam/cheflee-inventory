<?php

use App\Http\Controllers\ActivityController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BackupController;
use App\Http\Controllers\DeliveryController;
use App\Http\Controllers\ItemController;
use App\Http\Controllers\StoreController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

Route::get('/auth/status', [AuthController::class, 'status']);
Route::post('/auth/setup', [AuthController::class, 'setup']);
Route::post('/auth/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);

    Route::get('/config', fn () => response()->json(['stores' => config('inventory.stores')]));
    Route::get('/stores/{store}', [StoreController::class, 'show']);
    Route::put('/stores/{store}/cells', [StoreController::class, 'putCell']);

    Route::post('/items', [ItemController::class, 'store']);
    Route::delete('/items/{item}', [ItemController::class, 'destroy']);

    Route::post('/deliveries', [DeliveryController::class, 'store']);
    Route::put('/deliveries/{delivery}', [DeliveryController::class, 'update']);
    Route::delete('/deliveries/{delivery}', [DeliveryController::class, 'destroy']);

    Route::get('/activity', [ActivityController::class, 'index']);

    Route::get('/users', [UserController::class, 'index']);
    Route::post('/users', [UserController::class, 'store']);
    Route::put('/users/{user}/password', [UserController::class, 'resetPassword']);
    Route::delete('/users/{user}', [UserController::class, 'destroy']);

    Route::get('/backup', [BackupController::class, 'index']);
    Route::post('/backup/restore', [BackupController::class, 'restore']);
});
