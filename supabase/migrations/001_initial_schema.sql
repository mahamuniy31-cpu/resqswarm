-- ============================================================================
-- ResQSwarm — Supabase PostgreSQL Initial Schema & RLS Policies
-- Tables: profiles, emergencies, warehouses, suppliers, inventory_items,
--         vehicles, emergency_requests, request_items, deliveries,
--         delivery_items, ai_agent_runs, activity_logs, notifications,
--         road_hazards
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper: updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. PROFILES (Linked to Supabase Auth users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'Viewer'
    CHECK (role IN ('Administrator', 'Emergency Coordinator', 'Logistics Operator', 'Viewer')),
  department TEXT DEFAULT 'Command Operations',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helper function to fetch current user's role for RLS
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- 2. EMERGENCIES
CREATE TABLE IF NOT EXISTS public.emergencies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('Flood', 'Cyclone', 'Earthquake', 'Landslide', 'Fire', 'Supply disruption')),
  description TEXT NOT NULL,
  location TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  severity TEXT NOT NULL CHECK (severity IN ('Critical', 'High', 'Medium', 'Low')),
  affected_population INTEGER NOT NULL DEFAULT 0 CHECK (affected_population >= 0),
  status TEXT NOT NULL DEFAULT 'Detected'
    CHECK (status IN ('Detected', 'Assessing', 'Planning', 'Dispatched', 'In Progress', 'Resolved')),
  estimated_requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
  ai_recommendation JSONB,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_emergencies_severity ON public.emergencies(severity);
CREATE INDEX IF NOT EXISTS idx_emergencies_status ON public.emergencies(status);
CREATE INDEX IF NOT EXISTS idx_emergencies_coords ON public.emergencies(latitude, longitude);

-- 3. WAREHOUSES
CREATE TABLE IF NOT EXISTS public.warehouses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  location TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  capacity_units INTEGER NOT NULL DEFAULT 10000 CHECK (capacity_units > 0),
  manager_name TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Operational' CHECK (status IN ('Operational', 'Limited', 'Offline')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. SUPPLIERS
CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  location TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  available_products JSONB NOT NULL DEFAULT '[]'::jsonb,
  available_quantity INTEGER NOT NULL DEFAULT 0 CHECK (available_quantity >= 0),
  reliability_score NUMERIC(4,2) NOT NULL DEFAULT 0.90 CHECK (reliability_score >= 0 AND reliability_score <= 1),
  availability_status TEXT NOT NULL DEFAULT 'Available'
    CHECK (availability_status IN ('Available', 'Limited', 'Unavailable')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_suppliers_status ON public.suppliers(availability_status);

-- 5. INVENTORY ITEMS
CREATE TABLE IF NOT EXISTS public.inventory_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'Food packets', 'Drinking water', 'Medical kits', 'Medicines',
    'Blankets', 'Rescue equipment', 'Hygiene kits'
  )),
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  reserved_quantity INTEGER NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  unit TEXT NOT NULL DEFAULT 'units',
  warehouse_id UUID NOT NULL REFERENCES public.warehouses(id) ON DELETE CASCADE,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  low_stock_threshold INTEGER NOT NULL DEFAULT 100 CHECK (low_stock_threshold >= 0),
  expiry_date DATE,
  availability_status TEXT NOT NULL DEFAULT 'In Stock'
    CHECK (availability_status IN ('In Stock', 'Low Stock', 'Out of Stock')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_reserved_le_quantity CHECK (reserved_quantity <= quantity)
);

CREATE INDEX IF NOT EXISTS idx_inventory_category ON public.inventory_items(category);
CREATE INDEX IF NOT EXISTS idx_inventory_warehouse ON public.inventory_items(warehouse_id);

-- 6. VEHICLES
CREATE TABLE IF NOT EXISTS public.vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_number TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('Mini truck', 'Heavy truck', 'Ambulance', 'Relief van', 'Utility vehicle')),
  carrying_capacity_kg INTEGER NOT NULL CHECK (carrying_capacity_kg > 0),
  carrying_capacity_units INTEGER NOT NULL DEFAULT 500 CHECK (carrying_capacity_units > 0),
  current_location TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  assigned_warehouse_id UUID REFERENCES public.warehouses(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'Available'
    CHECK (status IN ('Available', 'Assigned', 'In Transit', 'Maintenance', 'Unavailable')),
  current_delivery_id UUID,
  eta_minutes INTEGER,
  is_simulated_telemetry BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vehicles_status ON public.vehicles(status);

-- 7. EMERGENCY REQUESTS
CREATE TABLE IF NOT EXISTS public.emergency_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_code TEXT NOT NULL UNIQUE,
  emergency_id UUID NOT NULL REFERENCES public.emergencies(id) ON DELETE CASCADE,
  destination TEXT NOT NULL,
  destination_lat DOUBLE PRECISION NOT NULL CHECK (destination_lat BETWEEN -90 AND 90),
  destination_lng DOUBLE PRECISION NOT NULL CHECK (destination_lng BETWEEN -180 AND 180),
  priority TEXT NOT NULL CHECK (priority IN ('Critical', 'High', 'Medium', 'Low')),
  fulfilment_status TEXT NOT NULL DEFAULT 'Pending'
    CHECK (fulfilment_status IN ('Pending', 'Approved', 'Dispatched', 'Fulfilled', 'Cancelled')),
  availability_assessment TEXT NOT NULL DEFAULT 'Checking'
    CHECK (availability_assessment IN ('Checking', 'Fully Available', 'Partially Available', 'Requires Supplier Procurement')),
  notes TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_requests_emergency ON public.emergency_requests(emergency_id);
CREATE INDEX IF NOT EXISTS idx_requests_status ON public.emergency_requests(fulfilment_status);

-- 8. REQUEST ITEMS
CREATE TABLE IF NOT EXISTS public.request_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.emergency_requests(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN (
    'Food packets', 'Drinking water', 'Medical kits', 'Medicines',
    'Blankets', 'Rescue equipment', 'Hygiene kits'
  )),
  item_name TEXT NOT NULL,
  required_quantity INTEGER NOT NULL CHECK (required_quantity > 0),
  allocated_quantity INTEGER NOT NULL DEFAULT 0 CHECK (allocated_quantity >= 0),
  unit TEXT NOT NULL DEFAULT 'units',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. DELIVERIES
CREATE TABLE IF NOT EXISTS public.deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dispatch_code TEXT NOT NULL UNIQUE,
  emergency_id UUID NOT NULL REFERENCES public.emergencies(id) ON DELETE CASCADE,
  request_id UUID UNIQUE REFERENCES public.emergency_requests(id) ON DELETE SET NULL,
  warehouse_id UUID NOT NULL REFERENCES public.warehouses(id) ON DELETE RESTRICT,
  vehicle_id UUID REFERENCES public.vehicles(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'Pending Approval'
    CHECK (status IN ('Pending Approval', 'Approved', 'Preparing', 'Dispatched', 'In Transit', 'Delivered', 'Failed', 'Cancelled')),
  origin_name TEXT NOT NULL,
  destination_name TEXT NOT NULL,
  origin_lat DOUBLE PRECISION NOT NULL,
  origin_lng DOUBLE PRECISION NOT NULL,
  destination_lat DOUBLE PRECISION NOT NULL,
  destination_lng DOUBLE PRECISION NOT NULL,
  route_polyline JSONB NOT NULL DEFAULT '[]'::jsonb,
  distance_km NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (distance_km >= 0),
  estimated_duration_min INTEGER NOT NULL DEFAULT 0 CHECK (estimated_duration_min >= 0),
  route_risk_score NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (route_risk_score >= 0 AND route_risk_score <= 100),
  routing_provider TEXT NOT NULL DEFAULT 'OSRM',
  progress_pct INTEGER NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  human_approved BOOLEAN NOT NULL DEFAULT FALSE,
  approved_by TEXT,
  approved_at TIMESTAMPTZ,
  dispatched_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  failure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_deliveries_status ON public.deliveries(status);
CREATE INDEX IF NOT EXISTS idx_deliveries_emergency ON public.deliveries(emergency_id);

-- Add FK back to vehicles.current_delivery_id now that deliveries exists
ALTER TABLE public.vehicles
  DROP CONSTRAINT IF EXISTS fk_vehicles_current_delivery;
ALTER TABLE public.vehicles
  ADD CONSTRAINT fk_vehicles_current_delivery
  FOREIGN KEY (current_delivery_id) REFERENCES public.deliveries(id) ON DELETE SET NULL;

-- 10. DELIVERY ITEMS
CREATE TABLE IF NOT EXISTS public.delivery_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id UUID NOT NULL REFERENCES public.deliveries(id) ON DELETE CASCADE,
  inventory_item_id UUID REFERENCES public.inventory_items(id) ON DELETE SET NULL,
  category TEXT NOT NULL,
  item_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL DEFAULT 'units',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. AI AGENT RUNS
CREATE TABLE IF NOT EXISTS public.ai_agent_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  orchestration_id UUID NOT NULL,
  emergency_id UUID REFERENCES public.emergencies(id) ON DELETE CASCADE,
  agent_name TEXT NOT NULL CHECK (agent_name IN (
    'Master Coordinator', 'Weather Intelligence', 'Inventory Intelligence',
    'Route Optimisation', 'Fleet Management', 'Dispatch & Monitoring'
  )),
  task_description TEXT NOT NULL,
  input_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  output_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  execution_status TEXT NOT NULL CHECK (execution_status IN ('Queued', 'Running', 'Completed', 'Awaiting Approval', 'Failed')),
  execution_mode TEXT NOT NULL DEFAULT 'RULE_BASED_FALLBACK' CHECK (execution_mode IN ('GEMINI_AI', 'RULE_BASED_FALLBACK')),
  duration_ms INTEGER NOT NULL DEFAULT 0 CHECK (duration_ms >= 0),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_runs_orchestration ON public.ai_agent_runs(orchestration_id);
CREATE INDEX IF NOT EXISTS idx_agent_runs_emergency ON public.ai_agent_runs(emergency_id);

-- 12. ACTIVITY LOGS
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical', 'success')),
  entity_type TEXT,
  entity_id UUID,
  actor TEXT NOT NULL DEFAULT 'System',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_created_at ON public.activity_logs(created_at DESC);

-- 13. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical', 'success')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  related_entity_type TEXT,
  related_entity_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_unread ON public.notifications(is_read, created_at DESC);

-- 14. ROAD HAZARDS
CREATE TABLE IF NOT EXISTS public.road_hazards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  hazard_type TEXT NOT NULL CHECK (hazard_type IN ('Flooded Road', 'Bridge Damaged', 'Landslide Blockage', 'Power Line Down', 'Traffic Bottleneck')),
  severity TEXT NOT NULL CHECK (severity IN ('Critical', 'High', 'Medium')),
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  radius_meters INTEGER NOT NULL DEFAULT 600 CHECK (radius_meters > 0),
  is_road_closed BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  reported_by TEXT NOT NULL DEFAULT 'Field Operations',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- UPDATED_AT TRIGGERS
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles', 'emergencies', 'warehouses', 'suppliers', 'inventory_items',
    'vehicles', 'emergency_requests', 'deliveries', 'road_hazards'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();', tbl, tbl);
  END LOOP;
END $$;

-- ============================================================================
-- ATOMIC STOCK RESERVATION FUNCTION (Prevents negative stock & double allocation)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.reserve_inventory_atomic(
  p_item_id UUID,
  p_reserve_qty INTEGER
) RETURNS public.inventory_items AS $$
DECLARE
  v_item public.inventory_items;
BEGIN
  IF p_reserve_qty <= 0 THEN
    RAISE EXCEPTION 'Reservation quantity must be positive';
  END IF;

  SELECT * INTO v_item FROM public.inventory_items WHERE id = p_item_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory item % not found', p_item_id;
  END IF;

  IF (v_item.quantity - v_item.reserved_quantity) < p_reserve_qty THEN
    RAISE EXCEPTION 'Insufficient available stock for % (available: %, requested: %)',
      v_item.name, (v_item.quantity - v_item.reserved_quantity), p_reserve_qty;
  END IF;

  UPDATE public.inventory_items
  SET reserved_quantity = reserved_quantity + p_reserve_qty,
      availability_status = CASE
        WHEN (quantity - (reserved_quantity + p_reserve_qty)) <= 0 THEN 'Out of Stock'
        WHEN (quantity - (reserved_quantity + p_reserve_qty)) <= low_stock_threshold THEN 'Low Stock'
        ELSE 'In Stock'
      END
  WHERE id = p_item_id
  RETURNING * INTO v_item;

  RETURN v_item;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_agent_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.road_hazards ENABLE ROW LEVEL SECURITY;

-- Profiles: users read own profile; Admins read/update all
CREATE POLICY profiles_select_own ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.current_user_role() = 'Administrator');
CREATE POLICY profiles_admin_all ON public.profiles FOR ALL
  USING (public.current_user_role() = 'Administrator');

-- Operational read access for authenticated users across core tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'emergencies', 'warehouses', 'suppliers', 'inventory_items', 'vehicles',
    'emergency_requests', 'request_items', 'deliveries', 'delivery_items',
    'ai_agent_runs', 'activity_logs', 'notifications', 'road_hazards'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_read_auth ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY %I_read_auth ON public.%I FOR SELECT TO authenticated USING (TRUE);', tbl, tbl);
  END LOOP;
END $$;

-- Write policies by Role
CREATE POLICY emergencies_write_coord ON public.emergencies FOR ALL TO authenticated
  USING (public.current_user_role() IN ('Administrator', 'Emergency Coordinator'))
  WITH CHECK (public.current_user_role() IN ('Administrator', 'Emergency Coordinator'));

CREATE POLICY requests_write_coord ON public.emergency_requests FOR ALL TO authenticated
  USING (public.current_user_role() IN ('Administrator', 'Emergency Coordinator', 'Logistics Operator'))
  WITH CHECK (public.current_user_role() IN ('Administrator', 'Emergency Coordinator', 'Logistics Operator'));

CREATE POLICY inventory_write_ops ON public.inventory_items FOR ALL TO authenticated
  USING (public.current_user_role() IN ('Administrator', 'Emergency Coordinator', 'Logistics Operator'))
  WITH CHECK (public.current_user_role() IN ('Administrator', 'Emergency Coordinator', 'Logistics Operator'));

CREATE POLICY vehicles_write_ops ON public.vehicles FOR ALL TO authenticated
  USING (public.current_user_role() IN ('Administrator', 'Emergency Coordinator', 'Logistics Operator'))
  WITH CHECK (public.current_user_role() IN ('Administrator', 'Emergency Coordinator', 'Logistics Operator'));

CREATE POLICY deliveries_write_ops ON public.deliveries FOR ALL TO authenticated
  USING (public.current_user_role() IN ('Administrator', 'Emergency Coordinator', 'Logistics Operator'))
  WITH CHECK (public.current_user_role() IN ('Administrator', 'Emergency Coordinator', 'Logistics Operator'));

CREATE POLICY hazards_write_coord ON public.road_hazards FOR ALL TO authenticated
  USING (public.current_user_role() IN ('Administrator', 'Emergency Coordinator', 'Logistics Operator'))
  WITH CHECK (public.current_user_role() IN ('Administrator', 'Emergency Coordinator', 'Logistics Operator'));

CREATE POLICY suppliers_write_ops ON public.suppliers FOR ALL TO authenticated
  USING (public.current_user_role() IN ('Administrator', 'Logistics Operator'))
  WITH CHECK (public.current_user_role() IN ('Administrator', 'Logistics Operator'));

CREATE POLICY warehouses_write_admin ON public.warehouses FOR ALL TO authenticated
  USING (public.current_user_role() = 'Administrator')
  WITH CHECK (public.current_user_role() = 'Administrator');

CREATE POLICY notifications_update_auth ON public.notifications FOR UPDATE TO authenticated
  USING (TRUE) WITH CHECK (TRUE);
