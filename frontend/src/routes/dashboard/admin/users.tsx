/**
 * Users (RF-AD1): suspend or reactivate an account.
 *
 * Suspension is reversible but locks someone out of the platform, so both
 * directions are confirmed and the dialog says what the person will see.
 */

import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, UserCheck, UserX } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Pill } from "@/components/dash/Badges";
import { Confirm } from "@/components/dash/Confirm";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { Pager } from "@/components/dash/Pager";
import { EmptyState, LoadingRows, QueryState } from "@/components/dash/States";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api, errorMessage, PAGE_SIZE } from "@/lib/api";
import type { AdminUserOut, UserRole } from "@/lib/api-types";
import { formatDate } from "@/lib/format";
import { keys } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { admin as t, roleLabels, ui } from "@/lib/texts";

const ROLES: UserRole[] = ["supplier", "company", "buyer", "admin"];

export const Route = createFileRoute("/dashboard/admin/users")({
  head: () => pageHead(t.users.title, t.users.subtitle),
  component: AdminUsers,
});

function AdminUsers() {
  const [page, setPage] = useState(1);
  const [role, setRole] = useState("all");
  const [state, setState] = useState("all");
  const [search, setSearch] = useState("");

  const params = {
    page,
    page_size: PAGE_SIZE,
    ...(role === "all" ? {} : { role: role as UserRole }),
    ...(state === "all" ? {} : { is_active: state === "active" }),
    ...(search.trim() ? { q: search.trim() } : {}),
  };

  const query = useQuery({
    queryKey: keys.adminUsers(params),
    queryFn: () => api.adminUsers(params),
  });

  return (
    <DashLayout title={t.users.title} subtitle={t.users.subtitle}>
      <Panel title={ui.filters}>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="relative md:col-span-1">
            <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label={t.users.search}
              placeholder={t.users.search}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              className="h-11 rounded-full pl-11 pr-5"
            />
          </div>

          <Select
            value={role}
            onValueChange={(value) => {
              setRole(value);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-11 rounded-full px-5" aria-label={t.users.role}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t.users.role}</SelectItem>
              {ROLES.map((value) => (
                <SelectItem key={value} value={value}>
                  {roleLabels[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={state}
            onValueChange={(value) => {
              setState(value);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-11 rounded-full px-5" aria-label={t.users.status}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t.users.status}</SelectItem>
              <SelectItem value="active">{t.users.active}</SelectItem>
              <SelectItem value="suspended">{t.users.suspended}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Panel>

      <div className="mt-6">
        <QueryState
          isPending={query.isPending}
          error={query.error}
          refetch={() => void query.refetch()}
          loading={<LoadingRows rows={6} />}
          isEmpty={(query.data?.items.length ?? 0) === 0}
          empty={<EmptyState icon={UserX} {...t.users.empty} />}
        >
          <Panel title={t.users.title}>
            <ul className="divide-y divide-border">
              {(query.data?.items ?? []).map((user) => (
                <li key={user.id}>
                  <UserRow user={user} />
                </li>
              ))}
            </ul>
          </Panel>
        </QueryState>

        {query.data && (
          <Pager
            page={query.data.page}
            pageSize={query.data.page_size}
            total={query.data.total}
            onChange={setPage}
            pending={query.isFetching}
          />
        )}
      </div>
    </DashLayout>
  );
}

function UserRow({ user }: { user: AdminUserOut }) {
  const queryClient = useQueryClient();

  const setActive = useMutation({
    mutationFn: (isActive: boolean) => api.setUserActive(user.id, isActive),
    onSuccess: () => {
      toast.success(t.users.updated);
      void queryClient.invalidateQueries({ queryKey: ["adminUsers"] });
      void queryClient.invalidateQueries({ queryKey: keys.adminStats() });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 py-4">
      <div className="min-w-0">
        <p className="truncate font-medium">{user.full_name}</p>
        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {user.wilaya ?? "—"} · {formatDate(user.created_at)}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Pill tone="neutral">{roleLabels[user.role]}</Pill>
        <Pill tone={user.is_active ? "positive" : "danger"}>
          {user.is_active ? t.users.active : t.users.suspended}
        </Pill>

        {user.is_active ? (
          <Confirm
            title={t.users.suspendTitle}
            text={t.users.suspendText}
            confirmLabel={t.users.suspend}
            destructive
            pending={setActive.isPending}
            onConfirm={() => setActive.mutate(false)}
          >
            <Button variant="outline" size="sm" className="min-h-11 rounded-full">
              <UserX className="size-4" /> {t.users.suspend}
            </Button>
          </Confirm>
        ) : (
          <Confirm
            title={t.users.reactivateTitle}
            text={t.users.reactivateText}
            confirmLabel={t.users.reactivate}
            pending={setActive.isPending}
            onConfirm={() => setActive.mutate(true)}
          >
            <Button size="sm" className="min-h-11 rounded-full">
              <UserCheck className="size-4" /> {t.users.reactivate}
            </Button>
          </Confirm>
        )}
      </div>
    </div>
  );
}
