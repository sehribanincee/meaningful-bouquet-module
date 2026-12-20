-- =====================================================================
-- order_items: özel buket detayı (çiçekler, ambalaj, vazo, kart notu)
-- Önceden sipariş kaydında bu bilgi kayboluyordu.
-- =====================================================================

ALTER TABLE order_items
ADD COLUMN IF NOT EXISTS custom_bouquet_details jsonb;

ALTER TABLE order_items
ADD COLUMN IF NOT EXISTS is_custom_bouquet boolean NOT NULL DEFAULT false;
