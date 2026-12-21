
"use client";

import { useState } from "react";
import type { FormEvent } from "react";

type Employee = {
  staffId: string;
  fullName: string;
  position: string;
  classification: string;
  batch: string;
  offDay: string;
};

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [error, setError] = useState("");

  function addEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const data = new FormData(form);

    const employee: Employee = {
      staffId: String(data.get("staffId")).trim(),
      fullName: String(data.get("fullName")).trim(),
      position: String(data.get("position")),
      classification: String(data.get("classification")),
      batch: String(data.get("batch")),
      offDay: String(data.get("offDay")),
    };

    if (!employee.staffId || !employee.fullName) {
      setError("Please enter a staff ID and full name.");
      return;
    }

    if (
      employees.some(
        (e) =>
          e.staffId.toLowerCase() ===
          employee.staffId.toLowerCase()
      )
    ) {
      setError("This staff ID already exists.");
      return;
    }

    setEmployees((previous) => [...previous, employee]);
    setError("");
    form.reset();
  }

  const fieldStyle =
    "w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white";

  return (
    <main className="p-6 md:p-10">
      <h1 className="text-3xl font-bold">
        Employee Management
      </h1>

      <form
        onSubmit={addEmployee}
        className="mt-8 rounded-xl border border-slate-700 bg-slate-900 p-6"
      >
        <h2 className="mb-6 text-xl font-semibold">
          Add Employee
        </h2>

        <div className="grid gap-4 md:grid-cols-2">
          <label>
            Staff ID
            <input
              name="staffId"
              placeholder="LC001"
              required
              className={fieldStyle}
            />
          </label>

          <label>
            Full Name
            <input
              name="fullName"
              required
              className={fieldStyle}
            />
          </label>

          <label>
            Position
            <select name="position" className={fieldStyle}>
              <option value="LC">Load Controller</option>
              <option value="SUP">Supervisor</option>
            </select>
          </label>

          <label>
            Classification
            <select
              name="classification"
              className={fieldStyle}
            >
              <option>Qualified</option>
              <option>Training</option>
              <option>Apprentice</option>
            </select>
          </label>

          <label>
            Initial Batch
            <select name="batch" className={fieldStyle}>
              <option>Morning</option>
              <option>Evening</option>
            </select>
          </label>

          <label>
            Weekly Day Off
            <select name="offDay" className={fieldStyle}>
              {[
                "Monday",
                "Tuesday",
                "Wednesday",
                "Thursday",
                "Friday",
                "Saturday",
                "Sunday",
              ].map((day) => (
                <option key={day}>{day}</option>
              ))}
            </select>
          </label>
        </div>

        {error && (
          <p role="alert" className="mt-4 text-red-400">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="mt-6 rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700"
        >
          Add Employee
        </button>
      </form>

      <section className="mt-10">
        <h2 className="text-xl font-semibold">
          Employees ({employees.length})
        </h2>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-800">
              <tr>
                <th className="p-3">Staff ID</th>
                <th className="p-3">Name</th>
                <th className="p-3">Position</th>
                <th className="p-3">Classification</th>
                <th className="p-3">Batch</th>
                <th className="p-3">Day Off</th>
              </tr>
            </thead>

            <tbody>
              {employees.map((employee) => (
                <tr
                  key={employee.staffId}
                  className="border-b border-slate-800"
                >
                  <td className="p-3">{employee.staffId}</td>
                  <td className="p-3">{employee.fullName}</td>
                  <td className="p-3">{employee.position}</td>
                  <td className="p-3">
                    {employee.classification}
                  </td>
                  <td className="p-3">{employee.batch}</td>
                  <td className="p-3">{employee.offDay}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {employees.length === 0 && (
            <p className="p-6 text-slate-400">
              No employees added yet.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
