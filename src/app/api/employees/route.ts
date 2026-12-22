type Employee = {
  staffId: string;
  fullName: string;
  position: string;
  classification: string;
  batch: string;
  offDay: string;
};

const employees: Employee[] = [
  {
    staffId: "LC001",
    fullName: "Demo Employee 01",
    position: "LC",
    classification: "Qualified",
    batch: "Morning",
    offDay: "Monday"
  },
  {
    staffId: "LC002",
    fullName: "Demo Employee 02",
    position: "LC",
    classification: "Qualified",
    batch: "Evening",
    offDay: "Tuesday"
  }
];

export async function GET() {
  return Response.json({
    success: true,
    count: employees.length,
    data: employees
  });
}

export async function POST(request: Request) {
  let body: unknown;

  // Rule V01: Check JSON format
  try {
    body = await request.json();
  } catch {
    return Response.json(
      {
        success: false,
        message: "Invalid JSON format."
      },
      { status: 400 }
    );
  }

  // Rule V02: Check required fields
  const requiredFields = [
    "staffId",
    "fullName",
    "position",
    "classification",
    "batch",
    "offDay"
  ] as const;

  if (
    typeof body !== "object" ||
    body === null ||
    Array.isArray(body)
  ) {
    return Response.json(
      {
        success: false,
        message: "Invalid employee data."
      },
      { status: 400 }
    );
  }

  const input = body as Record<string, unknown>;

  for (const field of requiredFields) {
    const value = input[field];

    if (
      typeof value !== "string" ||
      value.trim() === ""
    ) {
      return Response.json(
        {
          success: false,
          message: `${field} is required.`
        },
        { status: 400 }
      );
    }
  }

  const newEmployee: Employee = {
    staffId: String(input.staffId).trim().toUpperCase(),
    fullName: String(input.fullName).trim(),
    position: String(input.position).trim(),
    classification: String(input.classification).trim(),
    batch: String(input.batch).trim(),
    offDay: String(input.offDay).trim()
  };

  // Rules V03 and V04: Check duplicate Staff ID
  const duplicate = employees.some(
    (employee) =>
      employee.staffId.toUpperCase() === newEmployee.staffId
  );

  if (duplicate) {
    return Response.json(
      {
        success: false,
        message: "This staff ID already exists."
      },
      { status: 409 }
    );
  }

  // Rule V05: Accept valid employee
  employees.push(newEmployee);

  return Response.json(
    {
      success: true,
      message: "Employee created successfully",
      data: newEmployee
    },
    { status: 201 }
  );
}
