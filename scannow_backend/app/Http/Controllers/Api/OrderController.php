<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\Restaurant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    public function index(Request $request, Restaurant $restaurant): JsonResponse
    {
        $orders = $restaurant->orders()
            ->with('items')
            ->when($request->filled('status'), fn ($query) => $query->where('status', $this->normalizeStatus((string) $request->input('status'))))
            ->latest()
            ->get();

        return response()->json([
            'data' => $orders,
            'summary' => [
                'total' => $restaurant->orders()->count(),
                'pending' => $restaurant->orders()->where('status', Order::STATUS_PENDING)->count(),
                'completed' => $restaurant->orders()->where('status', Order::STATUS_COMPLETED)->count(),
                'cancelled' => $restaurant->orders()->where('status', Order::STATUS_CANCELLED)->count(),
            ],
        ]);
    }

    public function store(Request $request, Restaurant $restaurant): JsonResponse
    {
        $validated = $request->validate([
            'table_number' => ['nullable', 'string', 'max:50'],
            'customer_name' => ['nullable', 'string', 'max:255'],
            'customer_phone' => ['nullable', 'string', 'max:50'],
            'notes' => ['nullable', 'string'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.menu_item_id' => ['nullable', 'exists:menu_items,id'],
            'items.*.item_name' => ['nullable', 'string', 'max:255'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.unit_price' => ['nullable', 'numeric', 'min:0'],
            'items.*.special_instructions' => ['nullable', 'string'],
        ]);

        $order = DB::transaction(function () use ($restaurant, $validated) {
            $order = $restaurant->orders()->create([
                'order_number' => $this->uniqueOrderNumber(),
                'table_number' => $validated['table_number'] ?? null,
                'customer_name' => $validated['customer_name'] ?? null,
                'customer_phone' => $validated['customer_phone'] ?? null,
                'status' => Order::STATUS_PENDING,
                'notes' => $validated['notes'] ?? null,
                'total_amount' => 0,
            ]);

            $total = 0;

            foreach ($validated['items'] as $itemData) {
                $menuItem = null;

                if (! empty($itemData['menu_item_id'])) {
                    $menuItem = MenuItem::find($itemData['menu_item_id']);

                    if (! $menuItem || $menuItem->restaurant_id !== $restaurant->id) {
                        throw ValidationException::withMessages([
                            'items' => ['One or more menu items do not belong to this restaurant.'],
                        ]);
                    }
                }

                $quantity = (int) $itemData['quantity'];
                $unitPrice = (float) ($itemData['unit_price'] ?? $menuItem?->price ?? 0);
                $lineTotal = $quantity * $unitPrice;
                $total += $lineTotal;

                $order->items()->create([
                    'menu_item_id' => $menuItem?->id,
                    'item_name' => $itemData['item_name'] ?? $menuItem?->name ?? 'Menu item',
                    'quantity' => $quantity,
                    'unit_price' => $unitPrice,
                    'line_total' => $lineTotal,
                    'special_instructions' => $itemData['special_instructions'] ?? null,
                ]);
            }

            $order->update(['total_amount' => $total]);

            return $order->fresh('items');
        });

        return response()->json([
            'message' => 'Order created.',
            'data' => $order,
        ], 201);
    }

    public function show(Order $order): JsonResponse
    {
        return response()->json([
            'data' => $order->load(['restaurant', 'items.menuItem']),
        ]);
    }

    public function updateStatus(Request $request, Order $order): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', Rule::in([
                Order::STATUS_PENDING,
                Order::STATUS_COMPLETED,
                Order::STATUS_CANCELLED,
                'cancel',
                'canceled',
            ])],
        ]);

        $order->update([
            'status' => $this->normalizeStatus($validated['status']),
        ]);

        return response()->json([
            'message' => 'Order status updated.',
            'data' => $order->fresh('items'),
        ]);
    }

    public function destroy(Order $order): JsonResponse
    {
        $order->delete();

        return response()->json(['message' => 'Order deleted.']);
    }

    private function normalizeStatus(string $status): string
    {
        return match (strtolower(trim($status))) {
            'completed', 'complete' => Order::STATUS_COMPLETED,
            'cancel', 'canceled', 'cancelled' => Order::STATUS_CANCELLED,
            default => Order::STATUS_PENDING,
        };
    }

    private function uniqueOrderNumber(): string
    {
        do {
            $orderNumber = 'SN-'.now()->format('Ymd').'-'.random_int(1000, 9999);
        } while (Order::where('order_number', $orderNumber)->exists());

        return $orderNumber;
    }
}
