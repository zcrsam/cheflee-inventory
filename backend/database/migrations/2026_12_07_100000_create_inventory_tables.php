<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('username')->nullable()->after('name');
            $table->string('role')->default('cashier')->after('username'); // admin | cashier
            $table->foreignId('created_by')->nullable()->after('role')->constrained('users')->nullOnDelete();
            $table->string('created_by_name')->nullable()->after('created_by');
            $table->unique('username');
        });

        Schema::create('items', function (Blueprint $table) {
            $table->id();
            $table->string('store');                    // w1 | w2 | alcohol | foods | nonfood | noodles
            $table->string('name');
            $table->string('sku');
            $table->string('unit')->default('pc');
            $table->boolean('has_box')->default(true);
            $table->string('category')->default('');
            $table->decimal('price', 10, 2)->default(0);
            $table->unsignedInteger('min_stock')->default(0);   // alert level
            $table->unsignedInteger('pieces_per_box')->default(1);
            $table->unsignedInteger('opening_qty')->default(0);
            $table->unsignedSmallInteger('opening_year')->default(2026);
            $table->unsignedTinyInteger('opening_month')->default(0);
            $table->json('monthly_in')->nullable();     // 12 monthly stock-in totals (base figures)
            $table->json('monthly_out')->nullable();    // 12 monthly stock-out totals
            $table->timestamps();
            $table->index('store');
        });

        // Daily overrides: one row per item/year/month/direction holding a 31-day array.
        // Mirrors the original app's `ov` map ("itemId|in|2026|11" -> [31 ints]).
        Schema::create('stock_cells', function (Blueprint $table) {
            $table->id();
            $table->foreignId('item_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('year');
            $table->unsignedTinyInteger('month');       // 0-11
            $table->string('direction', 3);            // in | out
            $table->json('days');                      // 31 integers
            $table->timestamps();
            $table->unique(['item_id', 'year', 'month', 'direction']);
        });

        Schema::create('deliveries', function (Blueprint $table) {
            $table->id();
            $table->string('store');
            $table->foreignId('item_id')->nullable()->constrained()->nullOnDelete();
            $table->string('item_name');               // snapshot
            $table->string('unit')->default('pc');
            $table->date('delivery_date');
            $table->unsignedInteger('quantity');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('created_by_name')->nullable();
            $table->timestamps();
            $table->index(['store', 'delivery_date']);
        });

        Schema::create('activity_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('actor_username');
            $table->string('actor_name');
            $table->string('actor_role');
            $table->string('action');
            $table->string('store_key');
            $table->string('item_id')->nullable();
            $table->string('item_name');
            $table->string('item_unit')->default('pc');
            $table->string('entry_type', 3)->nullable();
            $table->unsignedInteger('quantity_before')->nullable();
            $table->unsignedInteger('quantity_after')->nullable();
            $table->date('activity_date');
            $table->text('details')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('activity_logs');
        Schema::dropIfExists('deliveries');
        Schema::dropIfExists('stock_cells');
        Schema::dropIfExists('items');
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('created_by');
            $table->dropColumn(['username', 'role', 'created_by_name']);
            $table->dropUnique(['username']);
        });
    }
};
