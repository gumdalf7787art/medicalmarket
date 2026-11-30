-- Join by product without scanning all guides for every product.
CREATE INDEX IF NOT EXISTS mm_guides_product_visibility ON mm_guides(product_id, published);
CREATE INDEX IF NOT EXISTS mm_guides_public_order ON mm_guides(published, updated DESC, slug);
