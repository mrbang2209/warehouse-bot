-- Warehouse Bot Database Schema
-- PostgreSQL 15+

-- ENUM types
CREATE TYPE user_role AS ENUM ('manager', 'staff');
CREATE TYPE entry_status AS ENUM ('pending', 'confirmed', 'rejected');
CREATE TYPE material_unit AS ENUM ('tấn', 'khối', 'bao', 'cái', 'kg');

-- Warehouses table: danh sách kho/công trường
CREATE TABLE warehouses (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    location TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Users table: telegram users với role và warehouse assignment
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    telegram_id BIGINT UNIQUE NOT NULL,
    username VARCHAR(100),
    full_name VARCHAR(200),
    role user_role NOT NULL DEFAULT 'staff',
    warehouse_id INTEGER REFERENCES warehouses(id),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_users_telegram_id ON users(telegram_id);
CREATE INDEX idx_users_warehouse_role ON users(warehouse_id, role) WHERE is_active = true;

-- Vehicles table: biển số xe tự động học từ dữ liệu
CREATE TABLE vehicles (
    id SERIAL PRIMARY KEY,
    license_plate VARCHAR(20) UNIQUE NOT NULL,
    first_seen TIMESTAMPTZ DEFAULT NOW(),
    last_seen TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_vehicles_license ON vehicles(license_plate);

-- Inventory entries: phiếu nhập kho
CREATE TABLE inventory_entries (
    id SERIAL PRIMARY KEY,
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
    user_id INTEGER NOT NULL REFERENCES users(id),
    vehicle_id INTEGER REFERENCES vehicles(id),
    entry_date TIMESTAMPTZ DEFAULT NOW(),
    status entry_status DEFAULT 'pending',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    confirmed_at TIMESTAMPTZ
);

CREATE INDEX idx_entries_warehouse_date ON inventory_entries(warehouse_id, entry_date DESC);
CREATE INDEX idx_entries_status ON inventory_entries(status) WHERE status = 'pending';

-- Entry items: chi tiết vật liệu trong mỗi phiếu nhập
CREATE TABLE entry_items (
    id SERIAL PRIMARY KEY,
    entry_id INTEGER NOT NULL REFERENCES inventory_entries(id) ON DELETE CASCADE,
    material_name VARCHAR(100) NOT NULL,
    quantity DECIMAL(10,2) NOT NULL CHECK (quantity > 0),
    unit material_unit NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_items_entry ON entry_items(entry_id);
CREATE INDEX idx_items_material ON entry_items(material_name, created_at DESC);

-- Seed data: warehouses
INSERT INTO warehouses (name, location) VALUES
('Kho A - Công trường Thủ Đức', 'Quận Thủ Đức, TP.HCM'),
('Kho B - Công trường Bình Dương', 'Thị xã Thuận An, Bình Dương');

-- Seed data: users
INSERT INTO users (telegram_id, username, full_name, role, warehouse_id) VALUES
(123456789, 'manager_nguyen', 'Nguyễn Văn A', 'manager', NULL),
(987654321, 'staff_kho_a', 'Trần Văn B', 'staff', 1),
(555666777, 'staff_kho_b', 'Lê Thị C', 'staff', 2);

-- Audit logs: track all actions
CREATE TABLE audit_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    action VARCHAR(50) NOT NULL,
    details JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_audit_user_time ON audit_logs(user_id, created_at DESC);
CREATE INDEX idx_audit_action ON audit_logs(action, created_at DESC);
