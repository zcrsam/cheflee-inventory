<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class UserController extends Controller
{
    private function admin(Request $request)
    {
        abort_unless($request->user()->isAdmin(), 403, 'Only an admin can manage accounts.');
    }

    private function present(User $u): array
    {
        return [
            'id' => $u->id, 'user' => $u->username, 'name' => $u->name, 'role' => $u->role,
            'createdByName' => $u->created_by_name,
            'createdAt' => $u->created_at?->toIso8601String(),
        ];
    }

    public function index(Request $request): JsonResponse
    {
        $this->admin($request);
        return response()->json(User::orderBy('created_at')->get()->map(fn (User $u) => $this->present($u)));
    }

    public function store(Request $request): JsonResponse
    {
        $this->admin($request);
        $data = $request->validate([
            'full_name' => 'required|string|max:255',
            'username' => ['required', 'string', 'min:3', 'max:64', 'regex:/^[a-z0-9._-]+$/i', 'unique:users,username'],
            'password' => 'required|string|min:6',
            'role' => 'required|in:admin,cashier',
        ]);
        $u = $request->user();
        $user = User::create([
            'name' => $data['full_name'],
            'username' => strtolower($data['username']),
            'email' => strtolower($data['username']).'@inventory.local',
            'password' => $data['password'],
            'role' => $data['role'],
            'created_by' => $u->id,
            'created_by_name' => $u->name.' ('.$u->username.')',
        ]);
        return response()->json(['user' => $this->present($user)], 201);
    }

    public function resetPassword(Request $request, User $user): JsonResponse
    {
        $this->admin($request);
        $data = $request->validate(['password' => 'required|string|min:6']);
        $user->update(['password' => $data['password']]);
        $user->tokens()->delete(); // force re-login with the new password
        return response()->json(['ok' => true]);
    }

    public function destroy(Request $request, User $user): JsonResponse
    {
        $this->admin($request);
        $u = $request->user();
        if ($user->id === $u->id) return response()->json(['error' => 'You cannot remove your own account while logged in.'], 422);
        if ($user->isAdmin() && User::where('role', 'admin')->count() <= 1) {
            return response()->json(['error' => 'The last admin account cannot be removed.'], 422);
        }
        $user->tokens()->delete();
        $user->delete();
        return response()->json(['ok' => true]);
    }
}
