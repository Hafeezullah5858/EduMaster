CREATE TABLE "transport_routes" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "baseMonthlyFee" DECIMAL(8,2) NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "transport_routes_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "transport_vehicles" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "routeId" UUID NOT NULL,
  "vehicleNo" TEXT NOT NULL,
  "registrationNo" TEXT NOT NULL,
  "capacity" INTEGER NOT NULL,
  "driverName" TEXT NOT NULL,
  "driverPhone" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "transport_vehicles_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "transport_assignments" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "studentId" UUID NOT NULL,
  "vehicleId" UUID NOT NULL,
  "pickupPoint" TEXT NOT NULL,
  "monthlyFee" DECIMAL(8,2) NOT NULL,
  "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "endDate" TIMESTAMP(3),
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "transport_assignments_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "transport_routes_schoolId_name_key" ON "transport_routes"("schoolId", "name");
CREATE INDEX "transport_routes_schoolId_isActive_idx" ON "transport_routes"("schoolId", "isActive");
CREATE UNIQUE INDEX "transport_vehicles_schoolId_vehicleNo_key" ON "transport_vehicles"("schoolId", "vehicleNo");
CREATE UNIQUE INDEX "transport_vehicles_schoolId_registrationNo_key" ON "transport_vehicles"("schoolId", "registrationNo");
CREATE INDEX "transport_vehicles_schoolId_routeId_isActive_idx" ON "transport_vehicles"("schoolId", "routeId", "isActive");
CREATE UNIQUE INDEX "transport_assignments_studentId_key" ON "transport_assignments"("studentId");
CREATE INDEX "transport_assignments_schoolId_vehicleId_isActive_idx" ON "transport_assignments"("schoolId", "vehicleId", "isActive");
ALTER TABLE "transport_routes" ADD CONSTRAINT "transport_routes_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "transport_vehicles" ADD CONSTRAINT "transport_vehicles_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "transport_vehicles" ADD CONSTRAINT "transport_vehicles_routeId_fkey" FOREIGN KEY ("routeId") REFERENCES "transport_routes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "transport_assignments" ADD CONSTRAINT "transport_assignments_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "transport_assignments" ADD CONSTRAINT "transport_assignments_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "transport_assignments" ADD CONSTRAINT "transport_assignments_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "transport_vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "transport_routes" ADD CONSTRAINT "transport_routes_fee_nonnegative_check" CHECK ("baseMonthlyFee" >= 0);
ALTER TABLE "transport_vehicles" ADD CONSTRAINT "transport_vehicles_capacity_check" CHECK ("capacity" >= 1 AND "capacity" <= 500);
ALTER TABLE "transport_assignments" ADD CONSTRAINT "transport_assignments_fee_nonnegative_check" CHECK ("monthlyFee" >= 0);
CREATE FUNCTION enforce_transport_vehicle_tenant_scope() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "transport_routes" WHERE "id" = NEW."routeId" AND "schoolId" = NEW."schoolId") THEN
    RAISE EXCEPTION 'Transport vehicle route must belong to the same school' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER transport_vehicles_tenant_scope BEFORE INSERT OR UPDATE OF "schoolId", "routeId" ON "transport_vehicles" FOR EACH ROW EXECUTE FUNCTION enforce_transport_vehicle_tenant_scope();
CREATE FUNCTION enforce_transport_assignment_tenant_scope() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "transport_vehicles" WHERE "id" = NEW."vehicleId" AND "schoolId" = NEW."schoolId") THEN
    RAISE EXCEPTION 'Transport assignment vehicle must belong to the same school' USING ERRCODE = '23514';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "students" WHERE "id" = NEW."studentId" AND "schoolId" = NEW."schoolId") THEN
    RAISE EXCEPTION 'Transport assignment student must belong to the same school' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER transport_assignments_tenant_scope BEFORE INSERT OR UPDATE OF "schoolId", "vehicleId", "studentId" ON "transport_assignments" FOR EACH ROW EXECUTE FUNCTION enforce_transport_assignment_tenant_scope();
