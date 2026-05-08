<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Restaurant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class RestaurantController extends Controller
{
    public function index(): JsonResponse
    {
        $restaurants = Restaurant::query()
            ->withCount(['menuItems', 'orders'])
            ->latest()
            ->get();

        return response()->json(['data' => $restaurants]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'user_id' => ['nullable', 'exists:users,id'],
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', 'unique:restaurants,slug'],
            'phone' => ['nullable', 'string', 'max:50'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string'],
            'description' => ['nullable', 'string'],
            'logo_url' => ['nullable', 'string', 'max:2048'],
            'logo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'primary_color' => ['nullable', 'string', 'max:20'],
        ]);

        if ($request->hasFile('logo')) {
            $validated['logo_url'] = $this->storeUploadedLogo($request);
        }

        $validated['slug'] = $validated['slug'] ?? $this->uniqueSlug($validated['name']);
        $validated['qr_code_token'] = (string) Str::uuid();

        $restaurant = Restaurant::create($validated);

        return response()->json([
            'message' => 'Restaurant created.',
            'data' => $restaurant,
        ], 201);
    }

    public function show(Restaurant $restaurant): JsonResponse
    {
        return response()->json([
            'data' => $restaurant->load(['menuItems', 'orders.items']),
        ]);
    }

    public function update(Request $request, Restaurant $restaurant): JsonResponse
    {
        \Illuminate\Support\Facades\Log::info('Update request received', [
            'method' => $request->method(),
            'has_file_logo' => $request->hasFile('logo'),
            'all_data' => $request->all(),
        ]);

        $validated = $request->validate([
            'user_id' => ['nullable', 'exists:users,id'],
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', Rule::unique('restaurants', 'slug')->ignore($restaurant)],
            'phone' => ['nullable', 'string', 'max:50'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string'],
            'description' => ['nullable', 'string'],
            'logo_url' => ['nullable', 'string', 'max:2048'],
            'logo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'primary_color' => ['nullable', 'string', 'max:20'],
        ]);

        if ($request->hasFile('logo')) {
            $validated['logo_url'] = $this->storeUploadedLogo($request);
        }

        if (! array_key_exists('slug', $validated) && array_key_exists('name', $validated)) {
            $validated['slug'] = $this->uniqueSlug($validated['name'], $restaurant->id);
        }

        $restaurant->update($validated);

        return response()->json([
            'message' => 'Restaurant updated.',
            'data' => $restaurant->fresh(),
        ]);
    }

    public function destroy(Restaurant $restaurant): JsonResponse
    {
        $restaurant->delete();

        return response()->json(['message' => 'Restaurant deleted.']);
    }

    private function uniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $baseSlug = Str::slug($name) ?: 'restaurant';
        $slug = $baseSlug;
        $counter = 2;

        while (
            Restaurant::where('slug', $slug)
                ->when($ignoreId, fn ($query) => $query->whereKeyNot($ignoreId))
                ->exists()
        ) {
            $slug = "{$baseSlug}-{$counter}";
            $counter++;
        }

        return $slug;
    }

    private function storeUploadedLogo(Request $request): string
    {
        $path = $request->file('logo')->store('restaurant-logos', 'public');

        return url(Storage::disk('public')->url($path));
    }
}
