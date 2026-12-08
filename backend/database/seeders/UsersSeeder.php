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
                'username' => env('SEED_ADMIN_USERNAME', 'chefleelkg'),
                'password' => env('SEED_ADMIN_PASSWORD', 'lkg2345'),
                'role' => 'admin',
            ],
            [
                'name' => 'Cashier',
                'username' => env('SEED_CASHIER_USERNAME', 'cashierlkg'),
                'password' => env('SEED_CASHIER_PASSWORD', 'cashierlkg2345'),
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
