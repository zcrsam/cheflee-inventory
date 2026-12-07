<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    private function profile(User $u): array
    {
        return [
            'id' => $u->id,
            'user' => $u->username,
            'name' => $u->name,
            'role' => $u->role,
        ];
    }

    private function tokenResponse(User $u): JsonResponse
    {
        return response()->json(['token' => $u->createToken('inventory')->plainTextToken, 'user' => $this->profile($u)]);
    }

    public function status(): JsonResponse
    {
        return response()->json(['needs_setup' => User::count() === 0]);
    }

    // first-run: create the initial admin (only while no accounts exist)
    public function setup(Request $request): JsonResponse
    {
        if (User::count() > 0) {
            return response()->json(['error' => 'An account already exists. Log in or ask the administrator to add an account.'], 409);
        }
        $data = $request->validate([
            'full_name' => 'required|string|max:255',
            'username' => ['required', 'string', 'min:3', 'max:64', 'regex:/^[a-z0-9._-]+$/i', 'unique:users,username'],
            'password' => 'required|string|min:8',
        ]);
        $username = strtolower($data['username']);
        $u = User::create([
            'name' => $data['full_name'],
            'username' => $username,
            'email' => $username.'@inventory.local',
            'password' => $data['password'],
            'role' => 'admin',
            'created_by_name' => 'Initial setup',
        ]);
        return $this->tokenResponse($u);
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'username' => 'required|string',
            'password' => 'required|string',
        ]);
        $u = User::where('username', strtolower(trim($data['username'])))->first();
        if (!$u || !Hash::check($data['password'], $u->password)) {
            return response()->json(['error' => 'Wrong username or password. Please try again.'], 422);
        }
        return $this->tokenResponse($u);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $this->profile($request->user())]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();
        return response()->json(['ok' => true]);
    }
}
