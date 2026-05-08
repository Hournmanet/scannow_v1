<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\MenuItemController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\RestaurantController;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => [
    'status' => 'ok',
    'app' => config('app.name'),
]);

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);
Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
Route::post('/verify-password-reset-code', [AuthController::class, 'verifyPasswordResetCode']);
Route::post('/reset-password', [AuthController::class, 'resetPassword']);

Route::apiResource('restaurants', RestaurantController::class);

Route::get('/restaurants/{restaurant}/menu-items', [MenuItemController::class, 'index']);
Route::post('/restaurants/{restaurant}/menu-items', [MenuItemController::class, 'store']);
Route::get('/menu-items/{menuItem}', [MenuItemController::class, 'show']);
Route::put('/menu-items/{menuItem}', [MenuItemController::class, 'update']);
Route::patch('/menu-items/{menuItem}', [MenuItemController::class, 'update']);
Route::delete('/menu-items/{menuItem}', [MenuItemController::class, 'destroy']);

Route::get('/restaurants/{restaurant}/orders', [OrderController::class, 'index']);
Route::post('/restaurants/{restaurant}/orders', [OrderController::class, 'store']);
Route::get('/orders/{order}', [OrderController::class, 'show']);
Route::patch('/orders/{order}/status', [OrderController::class, 'updateStatus']);
Route::delete('/orders/{order}', [OrderController::class, 'destroy']);
