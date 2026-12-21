"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  Download,
  Plus,
  RefreshCw,
  Warehouse,
} from "lucide-react";
import { ERP_MODULE_MAP, findErpScreen } from "@/modules/shared/registry";
import { SetupToolbar } from "../all-setup/components/SetupToolbar";
import { STORE_SETUP_TABS } from "./constants";
import { StoreSetupDataGrid } from "./components/StoreSetupDataGrid";
import { StoreSetupDataTable } from "./components/StoreSetupDataTable";
import { StoreSetupFormModal } from "./components/StoreSetupFormModal";
import { useStoreSetupState } from "./hooks/useStoreSetupState";

export default function StoreSetupWorkspace() {
  const mod = ERP_MODULE_MAP["material-management"];
  const screen = findErpScreen("material-management", "setup", "store-setup");
  const state = useStoreSetupState();

  return (
    <div className="flex-1 flex flex-col gap-3 w-full">
      {/* Breadcrumb + Hero Header */}
      <section className="surface-card rounded-2xl p-4 sm:p-5 overflow-hidden">
        <div className="top-sheen" />
        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium text-slate-500 dark:text-emerald-200/60 mb-3">
          <Link
            href={mod.href}
            className="hover:text-indigo-600 dark:hover:text-emerald-300 transition-colors"
          >
            {mod.label}
          </Link>
          <ChevronRight className="h-3 w-3 opacity-50" />
          <span>Forms</span>
          <ChevronRight className="h-3 w-3 opacity-50" />
          <span>Setup</span>
          <ChevronRight className="h-3 w-3 opacity-50" />
          <span className="font-semibold text-slate-800 dark:text-emerald-50">
            Store Setup
          </span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span
              className={`h-11 w-11 rounded-2xl border flex items-center justify-center shrink-0 ${mod.accentWrap}`}
            >
              <Warehouse className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                  Store Setup
                </h1>
                <span className="rounded-full bg-slate-100 dark:bg-emerald-300/[0.09] border border-slate-200/80 dark:border-emerald-300/[0.14] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700 dark:text-emerald-200">
                  {screen?.code ?? "MM-SET-04"}
                </span>
                <span className="rounded-full bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/80 dark:border-emerald-400/25 px-2.5 py-0.5 text-[10.5px] font-semibold text-indigo-700 dark:text-emerald-300">
                  3 Setup Tabs
                </span>
              </div>
              <p className="text-[13px] text-slate-500 dark:text-emerald-100/65 mt-1 max-w-2xl">
                {state.activeTabDef.description}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href={mod.href}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/35 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Module Hub
            </Link>

            <button
              type="button"
              onClick={state.handleRefresh}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/35 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 transition"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>

            <button
              type="button"
              onClick={state.handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] bg-white/95 dark:bg-emerald-300/[0.06] hover:border-indigo-300 dark:hover:border-emerald-400/35 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 transition"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>

            <button
              type="button"
              onClick={state.openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 dark:from-emerald-500 dark:to-[#006A4E] dark:hover:from-emerald-400 dark:hover:to-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-luminous dark:shadow-luminous-emerald transition"
            >
              <Plus className="h-3.5 w-3.5" />
              New {state.activeTabDef.singular}
            </button>
          </div>
        </div>
      </section>

      {/* 2-Tab Store Setup Workspace */}
      <section className="flex-1 flex flex-col surface-card rounded-2xl overflow-hidden">
        {/* Tab Bar */}
        <div
          role="tablist"
          aria-label="Store Setup Tabs"
          className="px-4 pt-3 pb-0 border-b border-slate-200/80 dark:border-emerald-300/[0.1] bg-slate-50/70 dark:bg-emerald-300/[0.025] overflow-x-auto"
        >
          <div className="flex items-center gap-1.5 min-w-max">
            {STORE_SETUP_TABS.map((tab, index) => {
              const Icon = tab.icon;
              const isActive = state.activeTab === tab.key;
              const count = state.tabCounts[tab.key];

              return (
                <button
                  key={tab.key}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  onClick={() => state.handleTabChange(tab.key)}
                  className={`group relative inline-flex items-center gap-2 rounded-t-xl px-4 py-2.5 text-xs font-semibold transition-all border-b-2 ${
                    isActive
                      ? "bg-white dark:bg-[#09201a] text-indigo-700 dark:text-emerald-200 border-indigo-600 dark:border-emerald-400 shadow-xs"
                      : "text-slate-600 dark:text-emerald-200/65 border-transparent hover:text-slate-900 dark:hover:text-emerald-100 hover:bg-white/60 dark:hover:bg-emerald-300/[0.05]"
                  }`}
                >
                  <span
                    className={`inline-flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-bold tabular-nums transition-colors ${
                      isActive
                        ? "bg-indigo-100 dark:bg-emerald-500/20 text-indigo-700 dark:text-emerald-200"
                        : "bg-slate-200/75 dark:bg-emerald-300/[0.08] text-slate-500 dark:text-emerald-200/60"
                    }`}
                  >
                    {index + 1}
                  </span>
                  <Icon
                    className={`h-3.5 w-3.5 ${
                      isActive
                        ? "text-indigo-600 dark:text-emerald-300"
                        : "text-slate-400 dark:text-emerald-200/50 group-hover:text-slate-600 dark:group-hover:text-emerald-200/80"
                    }`}
                  />
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                      isActive
                        ? "bg-indigo-600 dark:bg-emerald-500/25 text-white dark:text-emerald-100"
                        : "bg-slate-200/80 dark:bg-emerald-300/[0.09] text-slate-600 dark:text-emerald-200/70"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {state.activeTab === "store-setup" ? (
          <StoreSetupDataGrid
            allStores={state.allData.stores}
            filteredStores={state.filteredData.stores}
            activeTabDef={state.activeTabDef}
            isLoading={state.isLoadingStores}
            statusFilter={state.statusFilter}
            onStatusFilterChange={state.setStatusFilter}
            searchQuery={state.searchQuery}
            onSearchQueryChange={state.setSearchQuery}
            onCreate={state.openCreateModal}
            onEdit={state.openEditModal}
            onDuplicate={state.openDuplicateStoreModal}
            onRequestDelete={state.setDeleteTarget}
            onBulkToggleStatus={state.handleBulkToggleStoreStatus}
            onBulkDelete={state.handleBulkDeleteStores}
            onExportSelected={state.handleExportSelectedStoresCsv}
          />
        ) : (
          <>
            <SetupToolbar
              tabLabel={state.activeTabDef.label}
              statusFilter={state.statusFilter}
              onStatusFilterChange={state.setStatusFilter}
              searchQuery={state.searchQuery}
              onSearchQueryChange={state.setSearchQuery}
              filteredCount={state.currentFilteredCount}
              totalCount={state.tabCounts[state.activeTab]}
            />

            <StoreSetupDataTable
              activeTab={state.activeTab}
              activeTabDef={state.activeTabDef}
              filteredData={state.filteredData}
              hasQuery={Boolean(state.searchQuery.trim() || state.statusFilter !== "ALL")}
              onCreate={state.openCreateModal}
              onEdit={state.openEditModal}
              onRequestDelete={state.setDeleteTarget}
            />
          </>
        )}
      </section>

      {/* Create / Edit Modal */}
      <StoreSetupFormModal
        open={state.modalOpen}
        isEditing={state.isEditing}
        isSaving={state.isSaving}
        activeTab={state.activeTab}
        activeTabDef={state.activeTabDef}
        formError={state.formError}
        forms={state.forms}
        activeStores={state.activeStores}
        parentStoreOptions={state.parentStoreOptions}
        onClose={() => state.setModalOpen(false)}
        onSubmit={state.handleSave}
        onJumpToTab={(tab) => {
          state.setModalOpen(false);
          state.handleTabChange(tab);
        }}
        onChangeStore={state.updateStoreForm}
        onChangeWorkingDept={state.updateWorkingDeptForm}
        onChangeVerifierDept={state.updateVerifierDeptForm}
      />

      {/* Delete Confirmation Modal */}
      {state.deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4"
          onClick={() => state.setDeleteTarget(null)}
        >
          <div
            className="glass-elevated w-full max-w-md rounded-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <span className="h-10 w-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 flex items-center justify-center text-rose-600 dark:text-rose-300 shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                  Delete {state.activeTabDef.singular}?
                </h3>
                <p className="text-xs text-slate-500 dark:text-emerald-200/65 mt-1 leading-relaxed">
                  Are you sure you want to remove{" "}
                  <strong className="text-slate-800 dark:text-emerald-100">
                    {state.deleteTarget.label}
                  </strong>
                  ?{" "}
                  {state.deleteTarget.tab === "store-setup"
                    ? "This will permanently delete the record from HR_DEPTINFO."
                    : "This action removes the record from the current UI session."}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/75 dark:border-emerald-300/[0.1]">
              <button
                type="button"
                onClick={() => state.setDeleteTarget(null)}
                className="rounded-xl border border-slate-200/90 dark:border-emerald-300/[0.15] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-300/[0.08] transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={state.handleConfirmDelete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 px-4 py-2 text-xs font-semibold text-white transition"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
