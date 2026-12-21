"use client";

import React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ChevronRight, Download, FolderCog, Plus, RefreshCw } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ModalDialog";
import { APPLE_TAB_CONTENT_VARIANTS } from "@/config/motion";
import { ERP_MODULE_MAP, findErpScreen } from "@/modules/shared/registry";
import { SetupToolbar } from "@/modules/shared/setup";
import { ItemInfoDataGrid } from "./components/ItemInfoDataGrid";
import { SetupDataTable } from "./components/SetupDataTable";
import { SetupFormModal } from "./components/SetupFormModal";
import { SetupTabBar } from "./components/SetupTabBar";
import { useAllSetupState } from "./hooks/useAllSetupState";

export default function AllSetupWorkspace() {
  const mod = ERP_MODULE_MAP["material-management"];
  const screen = findErpScreen("material-management", "setup", "all-setup");
  const state = useAllSetupState();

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
          <span className="font-semibold text-slate-800 dark:text-emerald-50">All Setup</span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span
              className={`h-11 w-11 rounded-2xl border flex items-center justify-center shrink-0 ${mod.accentWrap}`}
            >
              <FolderCog className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                  All Setup
                </h1>
                <span className="rounded-full bg-slate-100 dark:bg-emerald-300/[0.09] border border-slate-200/80 dark:border-emerald-300/[0.14] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700 dark:text-emerald-200">
                  {screen?.code ?? "MM-SET-02"}
                </span>
                <span className="rounded-full bg-indigo-50 dark:bg-emerald-500/15 border border-indigo-200/80 dark:border-emerald-400/25 px-2.5 py-0.5 text-[10.5px] font-semibold text-indigo-700 dark:text-emerald-300">
                  5 Master Tabs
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

      {/* 5-Tab Master Workspace */}
      <section className="flex-1 flex flex-col surface-card rounded-2xl overflow-hidden">
        <SetupTabBar
          activeTab={state.activeTab}
          tabCounts={state.tabCounts}
          onSelectTab={state.handleTabChange}
        />

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={state.activeTab}
            variants={APPLE_TAB_CONTENT_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="flex-1 flex flex-col"
          >
            {state.activeTab === "item-info" ? (
              <ItemInfoDataGrid
                allItems={state.allItems}
                filteredItems={state.filteredData.items}
                activeTabDef={state.activeTabDef}
                isLoading={state.isLoadingItems}
                statusFilter={state.statusFilter}
                onStatusFilterChange={state.setStatusFilter}
                searchQuery={state.searchQuery}
                onSearchQueryChange={state.setSearchQuery}
                onCreate={state.openCreateModal}
                onEdit={state.openEditModal}
                onDuplicate={state.openDuplicateItemModal}
                onRequestDelete={state.setDeleteTarget}
                onBulkToggleStatus={state.handleBulkToggleItemStatus}
                onBulkDelete={state.handleBulkDeleteItems}
                onExportSelected={state.handleExportSelectedItemsCsv}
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

                <SetupDataTable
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
          </motion.div>
        </AnimatePresence>
      </section>

      <SetupFormModal
        open={state.modalOpen}
        isEditing={state.isEditing}
        isSaving={state.isSaving}
        activeTab={state.activeTab}
        activeTabDef={state.activeTabDef}
        formError={state.formError}
        forms={state.forms}
        parentItemOptions={state.parentItemOptions}
        activeUoms={state.activeUoms}
        activeGroups={state.activeGroups}
        activeItemTypes={state.activeItemTypes}
        onClose={() => state.setModalOpen(false)}
        onSubmit={state.handleSave}
        onJumpToTab={(tab) => {
          state.setModalOpen(false);
          state.handleTabChange(tab);
        }}
        onChangeItem={state.updateItemForm}
        onChangeUom={state.updateUomForm}
        onChangeGroup={state.updateGroupForm}
        onChangeItemType={state.updateItemTypeForm}
        onChangeReturnType={state.updateReturnTypeForm}
      />

      <ConfirmDialog
        open={Boolean(state.deleteTarget)}
        title={`Delete ${state.activeTabDef.singular}?`}
        description={
          <>
            Are you sure you want to permanently delete{" "}
            <span className="font-semibold text-slate-800 dark:text-emerald-100">
              {state.deleteTarget?.label}
            </span>
            ? This action cannot be undone.
          </>
        }
        onCancel={() => state.setDeleteTarget(null)}
        onConfirm={state.handleConfirmDelete}
      />
    </div>
  );
}
