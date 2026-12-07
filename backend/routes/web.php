<?php

use Illuminate\Support\Facades\Route;

// Serve the built React app (frontend/dist copied into public/ at deploy time).
// /api/* requests are handled by routes/api.php; real files in public/ (assets) are served by Apache directly.
Route::get('/{any}', function () {
    return response()->file(public_path('index.html'));
})->where('any', '^(?!api(?:/|$)).*$');
