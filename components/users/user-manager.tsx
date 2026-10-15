"use client";

import { useState } from "react";
import { createCashier, updateCashier } from "@/app/actions/users";
import { Button, ErrorText, Input, Label, Select, Spinner, SuccessText } from "@/components/ui";
import type { Profile } from "@/types/database";

export function UserManager({ users }: { users: Profile[] }) {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [editing, setEditing] = useState<Profile | null>(null);

  async function onCreate(formData: FormData) {
    setPending(true);
    setError(null);
    setSuccess(null);
    const result = await createCashier(formData);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSuccess("User created.");
  }

  async function onUpdate(formData: FormData) {
    if (!editing) return;
    setPending(true);
    setError(null);
    setSuccess(null);
    const result = await updateCashier(editing.id, formData);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSuccess("User updated.");
    setEditing(null);
  }

  return (
    <div className="space-y-8">
      <form key={editing?.id ?? "new"} action={editing ? onUpdate : onCreate} className="max-w-xl space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold text-slate-900">{editing ? `Edit ${editing.name}` : "Add User"}</h2>
        <div>
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" required defaultValue={editing?.name ?? ""} />
        </div>
        {!editing ? (
          <>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" required />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input id="password" name="password" type="password" minLength={6} required />
            </div>
            <div>
              <Label htmlFor="role">Role</Label>
              <Select id="role" name="role" defaultValue="cashier">
                <option value="cashier">Cashier</option>
                <option value="admin">Admin</option>
              </Select>
            </div>
          </>
        ) : null}
        {error ? <ErrorText>{error}</ErrorText> : null}
        {success ? <SuccessText>{success}</SuccessText> : null}
        <div className="flex gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? (
              <>
                <Spinner className="text-white" /> Saving...
              </>
            ) : editing ? (
              "Save User"
            ) : (
              "Create User"
            )}
          </Button>
          {editing ? (
            <Button variant="secondary" type="button" onClick={() => setEditing(null)}>
              Cancel
            </Button>
          ) : null}
        </div>
      </form>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Email</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-3 font-medium">{user.name}</td>
                <td className="px-4 py-3">{user.email}</td>
                <td className="px-4 py-3 capitalize">{user.role}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    className="text-sm font-semibold text-teal-700 hover:underline"
                    onClick={() => {
                      setEditing(user);
                      setError(null);
                      setSuccess(null);
                    }}
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
