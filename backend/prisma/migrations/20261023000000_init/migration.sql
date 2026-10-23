-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "ScenarioKind" AS ENUM ('email', 'login_page');

-- CreateEnum
CREATE TYPE "AttemptStatus" AS ENUM ('playing', 'passed', 'failed');

-- CreateEnum
CREATE TYPE "FailReason" AS ENUM ('breach', 'ransomware');

-- CreateEnum
CREATE TYPE "VerdictChoice" AS ENUM ('safe', 'report', 'signed_in');

-- CreateEnum
CREATE TYPE "IncidentStatus" AS ENUM ('open', 'solved', 'failed');

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "token_version" INTEGER NOT NULL DEFAULT 0,
    "failed_logins" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "login_challenges" (
    "id" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "code_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "resends" INTEGER NOT NULL DEFAULT 0,
    "consumed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scenarios" (
    "id" TEXT NOT NULL,
    "day" INTEGER NOT NULL,
    "kind" "ScenarioKind" NOT NULL,
    "is_phishing" BOOLEAN NOT NULL,
    "category" TEXT NOT NULL,
    "breach_damage" INTEGER NOT NULL DEFAULT 25,
    "malicious_attachment" BOOLEAN NOT NULL DEFAULT false,
    "content" JSONB NOT NULL,
    "red_flags" JSONB NOT NULL,
    "explanation" TEXT NOT NULL,

    CONSTRAINT "scenarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "day_attempts" (
    "id" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "day" INTEGER NOT NULL,
    "status" "AttemptStatus" NOT NULL DEFAULT 'playing',
    "score" INTEGER NOT NULL DEFAULT 0,
    "breach" INTEGER NOT NULL DEFAULT 0,
    "fail_reason" "FailReason",
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMP(3),

    CONSTRAINT "day_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attempt_scenarios" (
    "attempt_id" TEXT NOT NULL,
    "scenario_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "served_at" TIMESTAMP(3),

    CONSTRAINT "attempt_scenarios_pkey" PRIMARY KEY ("attempt_id","scenario_id")
);

-- CreateTable
CREATE TABLE "verdicts" (
    "id" SERIAL NOT NULL,
    "attempt_id" TEXT NOT NULL,
    "scenario_id" TEXT NOT NULL,
    "verdict" "VerdictChoice" NOT NULL,
    "correct" BOOLEAN NOT NULL,
    "seconds" DOUBLE PRECISION NOT NULL,
    "score_delta" INTEGER NOT NULL,
    "breach_delta" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verdicts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ransomware_incidents" (
    "id" TEXT NOT NULL,
    "attempt_id" TEXT NOT NULL,
    "solution" INTEGER,
    "tries_used" INTEGER NOT NULL DEFAULT 0,
    "deadline_at" TIMESTAMP(3) NOT NULL,
    "status" "IncidentStatus" NOT NULL DEFAULT 'open',

    CONSTRAINT "ransomware_incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER,
    "event" TEXT NOT NULL,
    "detail" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "login_challenges_user_id_idx" ON "login_challenges"("user_id");

-- CreateIndex
CREATE INDEX "day_attempts_user_id_day_idx" ON "day_attempts"("user_id", "day");

-- CreateIndex
CREATE UNIQUE INDEX "verdicts_attempt_id_scenario_id_key" ON "verdicts"("attempt_id", "scenario_id");

-- CreateIndex
CREATE INDEX "ransomware_incidents_attempt_id_idx" ON "ransomware_incidents"("attempt_id");

-- CreateIndex
CREATE INDEX "audit_log_user_id_idx" ON "audit_log"("user_id");

-- AddForeignKey
ALTER TABLE "login_challenges" ADD CONSTRAINT "login_challenges_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "day_attempts" ADD CONSTRAINT "day_attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attempt_scenarios" ADD CONSTRAINT "attempt_scenarios_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "day_attempts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attempt_scenarios" ADD CONSTRAINT "attempt_scenarios_scenario_id_fkey" FOREIGN KEY ("scenario_id") REFERENCES "scenarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verdicts" ADD CONSTRAINT "verdicts_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "day_attempts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verdicts" ADD CONSTRAINT "verdicts_scenario_id_fkey" FOREIGN KEY ("scenario_id") REFERENCES "scenarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ransomware_incidents" ADD CONSTRAINT "ransomware_incidents_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "day_attempts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

