<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class UsersSeeder extends Seeder
{
    public function run(): void
    {
        $accounts = [
            [
                'name' => 'Admin',
                'username' => env('SEED_ADMIN_USERNAME', 'cheefleelkg'),
                'password' => env('SEED_ADMIN_PASSWORD', 'lkg2345!'),
                'role' => 'admin',
            ],
            [
                'name' => 'Cashier',
                'username' => env('SEED_CASHIER_USERNAME', 'cashier'),
                'password' => env('SEED_CASHIER_PASSWORD', 'cashier123'),
                'role' => 'cashier',
            ],
        ];

        foreach ($accounts as $a) {
            // firstOrCreate: never overwrites an existing account's password.
            User::firstOrCreate(
                ['username' => strtolower($a['username'])],
                [
                    'name' => $a['name'],
                    'email' => strtolower($a['username']).'@inventory.local',
                    'password' => $a['password'],
                    'role' => $a['role'],
                ]
            );
        }
    }
}
