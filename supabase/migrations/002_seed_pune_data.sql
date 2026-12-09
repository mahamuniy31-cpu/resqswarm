-- ============================================================================
-- ResQSwarm — Realistic Pune, Maharashtra Demonstration Seed Data
-- Note: Coordinates represent realistic Pune disaster-response hubs and zones.
-- ============================================================================

-- Warehouses (Pune District Hubs)
INSERT INTO public.warehouses (id, name, code, location, latitude, longitude, capacity_units, manager_name, contact_phone, status)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'Warehouse Pune North (Bhosari)', 'WH-PNQ-N', 'MIDC Bhosari Sector 7, Pimpri-Chinchwad, Pune', 18.6298, 73.8475, 25000, 'Rajesh Kulkarni', '+91-20-2712-4401', 'Operational'),
  ('11111111-1111-4111-8111-111111111102', 'Warehouse Pune Central (Shivajinagar)', 'WH-PNQ-C', 'Ghole Road Depot, Shivajinagar, Pune', 18.5262, 73.8412, 16000, 'Meera Deshmukh', '+91-20-2553-8820', 'Operational'),
  ('11111111-1111-4111-8111-111111111103', 'Warehouse Pune East (Hadapsar)', 'WH-PNQ-E', 'Magarpatta Logistics Park, Hadapsar, Pune', 18.5089, 73.9259, 22000, 'Vikram Joshi', '+91-20-2689-1190', 'Operational'),
  ('11111111-1111-4111-8111-111111111104', 'Warehouse Pune South (Katraj)', 'WH-PNQ-S', 'Katraj Bypass Hub, Ambegaon, Pune', 18.4529, 73.8652, 18000, 'Ananya Patwardhan', '+91-20-2437-9045', 'Operational')
ON CONFLICT (code) DO NOTHING;

-- Suppliers
INSERT INTO public.suppliers (id, name, contact_name, contact_phone, contact_email, location, latitude, longitude, available_products, available_quantity, reliability_score, availability_status)
VALUES
  ('22222222-2222-4222-8222-222222222201', 'Sahyadri Relief Foods & Rations', 'Suresh Bhosale', '+91-98220-11401', 'dispatch@sahyadrifoods.example.in', 'Market Yard, Gultekdi, Pune', 18.4878, 73.8698, '["Food packets", "Drinking water"]', 6500, 0.96, 'Available'),
  ('22222222-2222-4222-8222-222222222202', 'Deccan MedTech & Trauma Supply', 'Dr. Kavita Gokhale', '+91-98220-22890', 'emergency@deccanmed.example.in', 'Erandwane Industrial Estate, Pune', 18.5071, 73.8294, '["Medical kits", "Medicines", "Hygiene kits"]', 2800, 0.94, 'Available'),
  ('22222222-2222-4222-8222-222222222203', 'Pavana Aqua & Hydration Co.', 'Nitin Chavan', '+91-98220-33512', 'logistics@pavanaaqua.example.in', 'Chinchwad MIDC, Pune', 18.6442, 73.8004, '["Drinking water", "Hygiene kits"]', 9000, 0.92, 'Available'),
  ('22222222-2222-4222-8222-222222222204', 'Western Ghats Rescue & Shelter Gear', 'Prashant Sawant', '+91-98220-44771', 'ops@wgrescue.example.in', 'Hinjewadi Phase 2, Pune', 18.5913, 73.7389, '["Blankets", "Rescue equipment"]', 1900, 0.89, 'Limited')
ON CONFLICT (id) DO NOTHING;

-- Inventory Items
INSERT INTO public.inventory_items (id, item_code, name, category, quantity, reserved_quantity, unit, warehouse_id, supplier_id, low_stock_threshold, expiry_date, availability_status)
VALUES
  ('33333333-3333-4333-8333-333333333301', 'INV-FP-001', 'Ready-to-Eat High-Energy Ration Pack', 'Food packets', 2400, 300, 'packets', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 400, '2027-08-30', 'In Stock'),
  ('33333333-3333-4333-8333-333333333302', 'INV-DW-001', 'Purified Drinking Water (1L Sealed)', 'Drinking water', 4200, 600, 'bottles', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222203', 600, '2027-12-31', 'In Stock'),
  ('33333333-3333-4333-8333-333333333303', 'INV-MK-001', 'Field Trauma & First-Aid Kit', 'Medical kits', 420, 60, 'kits', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222202', 100, '2027-06-15', 'In Stock'),
  ('33333333-3333-4333-8333-333333333304', 'INV-MD-001', 'ORS & Waterborne Antibiotic Pack', 'Medicines', 310, 40, 'packs', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222202', 120, '2027-05-20', 'In Stock'),
  ('33333333-3333-4333-8333-333333333305', 'INV-BL-001', 'Thermal Waterproof Relief Blanket', 'Blankets', 950, 100, 'blankets', '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222204', 200, NULL, 'In Stock'),
  ('33333333-3333-4333-8333-333333333306', 'INV-RE-001', 'Inflatable Raft & Rope Rescue Kit', 'Rescue equipment', 85, 15, 'kits', '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222204', 30, NULL, 'Low Stock'),
  ('33333333-3333-4333-8333-333333333307', 'INV-HK-001', 'Sanitation & Flood Hygiene Kit', 'Hygiene kits', 1100, 150, 'kits', '11111111-1111-4111-8111-111111111104', '22222222-2222-4222-8222-222222222203', 200, '2028-01-15', 'In Stock'),
  ('33333333-3333-4333-8333-333333333308', 'INV-FP-002', 'Family Dry Grain Emergency Box', 'Food packets', 1250, 0, 'boxes', '11111111-1111-4111-8111-111111111104', '22222222-2222-4222-8222-222222222201', 250, '2027-09-10', 'In Stock')
ON CONFLICT (item_code) DO NOTHING;

-- Vehicles
INSERT INTO public.vehicles (id, registration_number, name, type, carrying_capacity_kg, carrying_capacity_units, current_location, latitude, longitude, assigned_warehouse_id, status, is_simulated_telemetry)
VALUES
  ('44444444-4444-4444-8444-444444444401', 'MH-12-RS-101', 'Sahyadri Heavy Carrier 01', 'Heavy truck', 8000, 3500, 'Warehouse Pune North (Bhosari)', 18.6298, 73.8475, '11111111-1111-4111-8111-111111111101', 'Available', TRUE),
  ('44444444-4444-4444-8444-444444444402', 'MH-12-RS-102', 'Deccan Rapid Van 02', 'Relief van', 2500, 1200, 'Warehouse Pune Central (Shivajinagar)', 18.5262, 73.8412, '11111111-1111-4111-8111-111111111102', 'Available', TRUE),
  ('44444444-4444-4444-8444-444444444403', 'MH-12-RS-103', 'Trauma Med-Unit Alpha', 'Ambulance', 1200, 500, 'Warehouse Pune Central (Shivajinagar)', 18.5262, 73.8412, '11111111-1111-4111-8111-111111111102', 'Available', TRUE),
  ('44444444-4444-4444-8444-444444444404', 'MH-12-RS-104', 'Hadapsar Utility 4x4', 'Utility vehicle', 1800, 800, 'Warehouse Pune East (Hadapsar)', 18.5089, 73.9259, '11111111-1111-4111-8111-111111111103', 'Available', TRUE),
  ('44444444-4444-4444-8444-444444444405', 'MH-12-RS-105', 'Katraj Mini Hauler 05', 'Mini truck', 3500, 1600, 'Warehouse Pune South (Katraj)', 18.4529, 73.8652, '11111111-1111-4111-8111-111111111104', 'Available', TRUE),
  ('44444444-4444-4444-8444-444444444406', 'MH-12-RS-106', 'Pimpri Reserve Truck 06', 'Heavy truck', 7500, 3200, 'Warehouse Pune North (Bhosari)', 18.6298, 73.8475, '11111111-1111-4111-8111-111111111101', 'Maintenance', TRUE)
ON CONFLICT (registration_number) DO NOTHING;

-- Emergencies
INSERT INTO public.emergencies (id, title, type, description, location, latitude, longitude, severity, affected_population, status, estimated_requirements)
VALUES
  ('55555555-5555-4555-8555-555555555501', 'Mutha Riverbank Flash Flooding — Sinhagad Rd', 'Flood', 'Sudden discharge from Khadakwasla reservoir inundated low-lying housing clusters along Sinhagad Road and Ekta Nagari.', 'Ekta Nagari, Sinhagad Road, Pune', 18.4774, 73.8226, 'Critical', 4800, 'Planning', '[{"category":"Food packets","quantity":900,"unit":"packets"},{"category":"Drinking water","quantity":1400,"unit":"bottles"},{"category":"Medical kits","quantity":120,"unit":"kits"}]'),
  ('55555555-5555-4555-8555-555555555502', 'Kasba Peth & Shaniwar Wada Waterlogging', 'Flood', 'Storm drain overflow isolating senior-citizen wards and community shelters near Mutha right bank.', 'Kasba Peth, Central Pune', 18.5214, 73.8565, 'High', 2100, 'Dispatched', '[{"category":"Drinking water","quantity":600,"unit":"bottles"},{"category":"Blankets","quantity":250,"unit":"blankets"},{"category":"Hygiene kits","quantity":200,"unit":"kits"}]'),
  ('55555555-5555-4555-8555-555555555503', 'Pashan–Sus Hill Slope Landslide Alert', 'Landslide', 'Saturated hillside debris partially obstructed local access road; 340 residents relocated to temporary school shelter.', 'Sus Road, Pashan, Pune', 18.5457, 73.7745, 'Medium', 850, 'Assessing', '[{"category":"Food packets","quantity":300,"unit":"packets"},{"category":"Rescue equipment","quantity":20,"unit":"kits"}]')
ON CONFLICT (id) DO NOTHING;

-- Road Hazards
INSERT INTO public.road_hazards (id, title, hazard_type, severity, latitude, longitude, radius_meters, is_road_closed, is_active, reported_by)
VALUES
  ('66666666-6666-4666-8666-666666666601', 'Rajaram Bridge Submerged Approach', 'Flooded Road', 'Critical', 18.4882, 73.8342, 700, TRUE, TRUE, 'Pune Municipal Disaster Cell'),
  ('66666666-6666-4666-8666-666666666602', 'Mula-Mutha Bund Garden Causeway Waterlogging', 'Flooded Road', 'High', 18.5389, 73.8809, 500, TRUE, TRUE, 'Traffic Police Control')
ON CONFLICT (id) DO NOTHING;
