const MESSAGES: Record<string, string> = {
  not_authenticated: "You need to log in again.",
  profile_not_found: "Your user profile could not be found.",
  not_authorized: "You are not authorized.",
  counter_not_assigned: "No counter is assigned. Ask an admin to assign a counter.",
  invalid_payment_method: "Please choose Cash or Card.",
  empty_cart: "The cart is empty.",
  invalid_discount: "Discount cannot be negative or greater than the subtotal.",
  invalid_quantity: "Quantity must be a positive number.",
  product_not_found: "A product in the cart could not be found.",
  product_inactive: "A product in the cart is no longer available.",
  insufficient_stock: "Not enough stock available.",
  out_of_stock: "Product is out of stock.",
  sale_failed: "Sale could not be completed.",
  sale_not_found: "That order could not be found.",
  database_error: "Database connection failed.",
  product_delete_failed: "Product could not be deleted.",
  category_in_use: "This category cannot be deleted because products use it.",
};

export function friendlyError(error: unknown, fallback = "Something went wrong. Please try again.") {
  const raw =
    typeof error === "string"
      ? error
      : error && typeof error === "object" && "message" in error
        ? String((error as { message: unknown }).message)
        : "";

  const lower = raw.toLowerCase();

  for (const [code, message] of Object.entries(MESSAGES)) {
    if (lower.includes(code.toLowerCase()) || raw === code) {
      return message;
    }
  }

  if (lower.includes("insufficient_stock") || lower.includes("stock")) {
    return MESSAGES.insufficient_stock;
  }
  if (lower.includes("not authorized") || lower.includes("row-level security")) {
    return MESSAGES.not_authorized;
  }
  if (lower.includes("fetch") || lower.includes("network") || lower.includes("failed to fetch")) {
    return MESSAGES.database_error;
  }

  return fallback;
}
