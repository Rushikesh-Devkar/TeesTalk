# TEESTALK architecture
React SPA (Vite) → REST /api/v1 → Express → MongoDB Atlas. Cloudinary, Cashfree, Shiprocket and email sit behind service modules on the server.
In production Express also serves client/dist (one deployable service). /admin is a lazy-loaded route; admin APIs are role-checked.

## Folders (target)
    server/src/{config,models,middleware,modules/<name>/{routes,controller,service,schema},integrations,utils}
    server/tests
    client/src/{api,components,features,pages,admin,store,hooks,lib}

## Schemas (all timestamped; money stored as integer paise)
| Model | Key fields | Index |
|---|---|---|
| User | name, email, phone, passwordHash, isBlocked, emailVerified | email unique |
| AdminUser | name, email, passwordHash, role | email unique |
| Address | user, name, phone, line1, line2, city, state, pincode | user |
| Category | name, slug, parent, image, isVisible | slug unique |
| Product | name, slug, category, description, material, fit, images, sizeChart, flags, isPublished, ratingAvg, soldCount | slug unique, text, category |
| ProductVariant | product, sku, size, color, price, salePrice, stock | sku unique; product+size+color unique |
| Cart / Wishlist | user, items (variant, qty) / products | user unique |
| Order | orderNo, user, items snapshot (name, sku, size, color, price, qty), address snapshot, totals, coupon, status, history | orderNo unique, user, status |
| HangingCollection | heading, scroll speed, pause duration, ordered product/image/visibility/related-product entries | key unique |
| Payment | order, method, cashfreeOrderId, status | cashfreeOrderId unique |
| Coupon | code, type, value, minOrder, maxDiscount, expiresAt, usageLimit, usedCount, isActive | code unique |
| Review | user, product, rating, text, status | user+product unique |
| Shipment | order, shiprocketId, awb, labelUrl, status | order, awb |
| Return / Refund | order, items, reason, status / return, payment, amount, status | order |
| InventoryTransaction | variant, change, reason, order, admin | variant+createdAt |
| Banner, NewsletterSubscriber, ContactMessage, Settings | content and store config | subscriber email unique |

Stock is reduced with a conditional update ({_id, stock: {$gte: qty}}) inside a transaction, so it cannot oversell.

## Phases
1 Setup · 2 Models + APIs · 3 Customer site · 4 Admin · 5 Cart, checkout, payments · 6 Shipping · 7 Tests, security · 8 SEO, deployment

## Credentials needed
MongoDB Atlas URI (Phase 2); Cloudinary cloud name, key, secret (2); SMTP or email API key (2); Cashfree App ID, secret, webhook secret and sandbox mode (5); COD radius center coordinates (5); Shiprocket API user email and password (6); Google Analytics ID and Search Console (8).
Configure the Cashfree webhook URL as `/api/v1/webhooks/cashfree`; payment completion is confirmed against Cashfree's server-side order status before an order is created.
