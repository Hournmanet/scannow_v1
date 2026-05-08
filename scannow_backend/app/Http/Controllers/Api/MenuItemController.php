<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MenuItem;
use App\Models\Restaurant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class MenuItemController extends Controller
{
    public function index(Request $request, Restaurant $restaurant): JsonResponse
    {
        $menuItems = $restaurant->menuItems()
            ->when($request->filled('category'), fn ($query) => $query->where('category', $this->normalizeCategory((string) $request->input('category'))))
            ->when($request->filled('search'), fn ($query) => $query->where('name', 'like', '%'.((string) $request->input('search')).'%'))
            ->when($request->filled('available'), fn ($query) => $query->where('is_available', filter_var($request->input('available'), FILTER_VALIDATE_BOOLEAN)))
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        return response()->json(['data' => $menuItems]);
    }

    public function store(Request $request, Restaurant $restaurant): JsonResponse
    {
        $validated = $request->validate($this->rules());
        $validated['category'] = $this->normalizeCategory($validated['category'] ?? 'food');
        unset($validated['image']);

        if ($request->hasFile('image')) {
            $validated['image_url'] = $this->storeImage($request);
        }

        $menuItem = $restaurant->menuItems()->create($validated);

        return response()->json([
            'message' => 'Menu item created.',
            'data' => $menuItem,
        ], 201);
    }

    public function show(MenuItem $menuItem): JsonResponse
    {
        return response()->json([
            'data' => $menuItem->load('restaurant'),
        ]);
    }

    public function update(Request $request, MenuItem $menuItem): JsonResponse
    {
        $validated = $request->validate($this->rules(isUpdate: true));
        unset($validated['image']);

        if (array_key_exists('category', $validated)) {
            $validated['category'] = $this->normalizeCategory($validated['category']);
        }

        if ($request->hasFile('image')) {
            $this->deleteStoredImage($menuItem);
            $validated['image_url'] = $this->storeImage($request);
        }

        $menuItem->update($validated);

        return response()->json([
            'message' => 'Menu item updated.',
            'data' => $menuItem->fresh(),
        ]);
    }

    public function destroy(MenuItem $menuItem): JsonResponse
    {
        $this->deleteStoredImage($menuItem);
        $menuItem->delete();

        return response()->json(['message' => 'Menu item deleted.']);
    }

    private function rules(bool $isUpdate = false): array
    {
        $required = $isUpdate ? 'sometimes' : 'required';

        return [
            'name' => [$required, 'string', 'max:255'],
            'category' => ['sometimes', 'string', 'max:100'],
            'description' => ['nullable', 'string'],
            'price' => [$required, 'numeric', 'min:0'],
            'preparation_time_minutes' => ['nullable', 'integer', 'min:0'],
            'image_url' => ['nullable', 'string', 'max:2048'],
            'image' => ['nullable', 'image', 'max:5120'],
            'is_available' => ['sometimes', 'boolean'],
            'is_vegetarian' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ];
    }

    private function normalizeCategory(string $category): string
    {
        return match (strtolower(trim($category))) {
            'drink', 'drinks' => 'drinks',
            'desert', 'dessert', 'desserts' => 'dessert',
            default => 'food',
        };
    }

    private function storeImage(Request $request): string
    {
        $path = $request->file('image')->store('menu-items', 'public');

        return $request->getSchemeAndHttpHost().Storage::url($path);
    }

    private function deleteStoredImage(MenuItem $menuItem): void
    {
        $imageUrl = $menuItem->image_url;

        if (! $imageUrl) {
            return;
        }

        $storagePrefix = '/storage/';
        $pathStart = strpos($imageUrl, $storagePrefix);

        if ($pathStart === false) {
            return;
        }

        $path = substr($imageUrl, $pathStart + strlen($storagePrefix));

        if ($path) {
            Storage::disk('public')->delete($path);
        }
    }
}
