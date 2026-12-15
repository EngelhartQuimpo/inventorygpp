"use client";

import { useEffect, useState, useActionState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { createEmployee, deleteEmployee, resetEmployeePassword, updateEmployee } from "../../lib/inventory/actions";
import { formatDate } from "../../lib/inventory/demo-data";
import { Dialog, PageHeader } from "./shared";

export default function UsersView({ users, configured }) {
  const safeUsers = Array.isArray(users)
    ? users.filter((user) => user && typeof user.id === "string")
    : [];
  const [isOpen, setIsOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [passwordUser, setPasswordUser] = useState(null);
  const [deleteUser, setDeleteUser] = useState(null);
  const [passwordError, setPasswordError] = useState("");
  const [state, action, pending] = useActionState(createEmployee, null);
  const [transitionPending, startTransition] = useTransition();
  const router = useRouter();

  useEffect(() => { if (state?.success) { setIsOpen(false); router.refresh(); } }, [state, router]);

  function resetPassword(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    if (formData.get("password") !== formData.get("confirmPassword")) {
      setPasswordError("Passwords do not match.");
      return;
    }

    setPasswordError("");
    formData.set("userId", passwordUser.id);
    startTransition(async () => {
      const result = await resetEmployeePassword(formData);
      if (result?.success) {
        setPasswordUser(null);
        window.alert("Password reset successfully.");
      } else {
        setPasswordError(result?.error || "Unable to reset this employee's password.");
      }
    });
  }

  function saveUser(event) {
    event.preventDefault();
    const userId = selectedUser?.id;
    if (!userId) {
      setSelectedUser(null);
      return;
    }
    const formData = new FormData(event.currentTarget);
    formData.set("userId", userId);
    startTransition(async () => { const result = await updateEmployee(formData); if (result?.success) { setSelectedUser(null); router.refresh(); } else window.alert(result?.error || "Unable to update this employee."); });
  }

  function removeUser() {
    if (!deleteUser) return;
    const formData = new FormData();
    formData.set("userId", deleteUser.id);
    startTransition(async () => {
      const result = await deleteEmployee(formData);
      if (result?.success) {
        setDeleteUser(null);
        router.refresh();
      } else {
        window.alert(result?.error || "Unable to delete this employee.");
      }
    });
  }

  return <main className="workspace-content"><PageHeader title="User Management" subtitle="Create, edit, and manage team access for the inventory system." actions={<button type="button" className="button-primary" onClick={() => setIsOpen(true)} disabled={!configured}><UserPlus size={16} /> Create user</button>} />
    <div className="users-layout"><section className="surface user-create-panel"><h2>Create user</h2><p>Only administrators can manage access roles and account status.</p><button type="button" className="button-primary user-create-trigger" onClick={() => setIsOpen(true)} disabled={!configured}><UserPlus size={16} /> Add employee account</button>{!configured ? <div className="setup-notice compact-notice">Connect Hexclave and bootstrap the first administrator to enable account management. See SETUP.md.</div> : <div className="security-note"><strong>Account policy</strong><span>Self-registration is disabled. All employees sign in with accounts created by an administrator.</span></div>}</section>
      <section className="users-list"><div className="users-list-heading"><div><h2>Existing users</h2><p>Manage employee access and permission levels.</p></div><span>{safeUsers.length} accounts</span></div>{safeUsers.map((user) => <article className="employee-card" key={user.id}><div className="employee-heading"><span className="employee-avatar">{(user.displayName || user.primaryEmail || "?").slice(0, 1).toUpperCase()}</span><div><strong>{user.displayName || "Unnamed employee"}</strong><span>{user.primaryEmail}</span></div><span className={`status-pill ${user.status === "active" ? "status-good" : "status-neutral"}`}>{user.status === "active" ? "Active" : "Inactive"}</span></div><div className="employee-meta"><span>{user.role === "admin" ? "Admin" : user.role === "manager" ? "Manager" : "Staff"}</span><span>Created {formatDate(user.signedUpAt, { dateStyle: "medium" })}</span></div><div className="employee-actions"><button type="button" className="button-small" onClick={() => setSelectedUser(user)} disabled={!configured}>Edit access</button>{["staff", "manager"].includes(user.role) ? <button type="button" className="button-small" onClick={() => { setPasswordError(""); setPasswordUser(user); }} disabled={!configured}>Reset password</button> : null}<button type="button" className="button-small" onClick={() => { const formData = new FormData(); formData.set("userId", user.id); formData.set("role", user.role); formData.set("status", user.status === "active" ? "inactive" : "active"); startTransition(async () => { const result = await updateEmployee(formData); if (result?.success) router.refresh(); else window.alert(result?.error || "Unable to update this employee."); }); }} disabled={!configured || transitionPending}>{user.status === "active" ? "Deactivate" : "Reactivate"}</button><button type="button" className="button-small button-danger" onClick={() => setDeleteUser(user)} disabled={!configured || transitionPending}>Delete</button></div></article>)}
      </section></div>
    {isOpen ? <Dialog title="Create user" description="Set up an employee account. Share the temporary password securely." onClose={() => setIsOpen(false)}><form action={action} className="dialog-form"><label>Full name<input name="displayName" placeholder="Employee name" required /></label><label>Email<input name="email" type="email" placeholder="name@gppowers.com" required /></label><label>Temporary password<input name="password" type="password" minLength="8" maxLength="256" autoComplete="new-password" placeholder="At least 8 characters" required /></label><label>Role<select name="role" defaultValue="staff"><option value="staff">Staff</option><option value="manager">Manager</option><option value="admin">Administrator</option></select></label>{state?.error ? <p className="form-error">{state.error}</p> : null}<div className="dialog-actions"><button type="button" className="button-secondary" onClick={() => setIsOpen(false)}>Cancel</button><button type="submit" className="button-primary" disabled={pending}>{pending ? "Creating..." : "Create user"}</button></div></form></Dialog> : null}
    {selectedUser ? <Dialog title="Edit account access" description={selectedUser.primaryEmail} onClose={() => setSelectedUser(null)}><form className="dialog-form" onSubmit={saveUser}><label>Role<select name="role" defaultValue={selectedUser.role}><option value="staff">Staff</option><option value="manager">Manager</option><option value="admin">Administrator</option></select></label><label>Status<select name="status" defaultValue={selectedUser.status}><option value="active">Active</option><option value="inactive">Inactive</option></select></label><div className="dialog-actions"><button type="button" className="button-secondary" onClick={() => setSelectedUser(null)}>Cancel</button><button type="submit" className="button-primary" disabled={transitionPending}>{transitionPending ? "Saving..." : "Save changes"}</button></div></form></Dialog> : null}
    {passwordUser ? <Dialog title="Reset employee password" description={`Set a new password for ${passwordUser.primaryEmail}.`} onClose={() => { setPasswordUser(null); setPasswordError(""); }}><form className="dialog-form" onSubmit={resetPassword}><label>New password<input name="password" type="password" minLength="8" maxLength="256" autoComplete="new-password" placeholder="At least 8 characters" required /></label><label>Confirm password<input name="confirmPassword" type="password" minLength="8" maxLength="256" autoComplete="new-password" placeholder="Enter the password again" required /></label>{passwordError ? <p className="form-error" role="alert">{passwordError}</p> : null}<p className="security-note"><strong>Password security</strong><span>Share the new password securely. The employee should change it after their next sign-in.</span></p><div className="dialog-actions"><button type="button" className="button-secondary" onClick={() => { setPasswordUser(null); setPasswordError(""); }}>Cancel</button><button type="submit" className="button-primary" disabled={transitionPending}>{transitionPending ? "Resetting..." : "Reset password"}</button></div></form></Dialog> : null}
    {deleteUser ? <Dialog title="Delete employee account" description={`Permanently delete ${deleteUser.primaryEmail}? This action cannot be undone.`} onClose={() => setDeleteUser(null)}><div className="dialog-form"><p className="delete-warning">The account and its authentication access will be permanently removed.</p><div className="dialog-actions"><button type="button" className="button-secondary" onClick={() => setDeleteUser(null)}>Cancel</button><button type="button" className="button-danger-solid" onClick={removeUser} disabled={transitionPending}>{transitionPending ? "Deleting..." : "Delete account"}</button></div></div></Dialog> : null}
  </main>;
}