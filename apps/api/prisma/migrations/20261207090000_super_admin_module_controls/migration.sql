CREATE TABLE "platform_module_settings" (
  "id" UUID NOT NULL,
  "moduleKey" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "visible" BOOLEAN NOT NULL DEFAULT true,
  "maintenanceMessage" TEXT,
  "updatedByUserId" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "platform_module_settings_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "platform_module_settings_moduleKey_key" ON "platform_module_settings"("moduleKey");

CREATE TABLE "school_module_settings" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "moduleKey" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "visible" BOOLEAN NOT NULL DEFAULT true,
  "adminNote" TEXT,
  "updatedByUserId" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "school_module_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_module_settings_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "school_module_settings_schoolId_moduleKey_key" ON "school_module_settings"("schoolId", "moduleKey");
CREATE INDEX "school_module_settings_moduleKey_enabled_idx" ON "school_module_settings"("moduleKey", "enabled");
