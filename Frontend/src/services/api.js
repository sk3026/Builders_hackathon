const API_BASE = "/api";

function authHeaders(token) {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request(url, options = {}) {
  const response = await fetch(url, options);
  const contentType = response.headers.get("content-type") ?? "";
  const payload = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const message =
      typeof payload === "object" && payload !== null
        ? payload.detail ?? payload.message ?? payload.error
        : payload;
    throw new Error(message || `Request failed (${response.status})`);
  }

  return payload;
}

export function loginUser(email, role, password = "") {
  return request(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, role, password }),
  })
}

export function registerUser(account) {
  return request(`${API_BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(account),
  });
}

export function submitApplication(formData, token) {
  return request(`${API_BASE}/applications`, {
    method: "POST",
    headers: authHeaders(token),
    body: formData,
  });
}

export function streamReActProgress(
  applicationId,
  { onStep, onComplete, onError },
) {
  const source = new EventSource(
    `${API_BASE}/applications/${encodeURIComponent(applicationId)}/stream`,
  );
  let closed = false;

  const close = () => {
    if (!closed) {
      closed = true;
      source.close();
    }
  };

  const handleData = (event, callback) => {
    if (closed) return;

    try {
      callback(JSON.parse(event.data));
    } catch (error) {
      close();
      onError(
        error instanceof SyntaxError
          ? new Error("The verification stream returned invalid data.")
          : error,
      );
    }
  };

  source.addEventListener("step", (event) => {
    handleData(event, onStep);
  });

  source.addEventListener("complete", (event) => {
    handleData(event, (data) => {
      close();
      onComplete(data);
    });
  });

  source.addEventListener("error", (event) => {
    if (event.data) {
      handleData(event, (data) => {
        close();
        onError(data);
      });
      return;
    }

    close();
    onError(new Error("The verification stream disconnected."));
  });

  return close;
}

export function fetchApplications(token) {
  return request(`${API_BASE}/applications`, {
    headers: authHeaders(token),
  });
}

export function submitDecision(applicationId, decision, finalMessage, token) {
  return request(
    `${API_BASE}/applications/${encodeURIComponent(applicationId)}/decision`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(token),
      },
      body: JSON.stringify({ decision, finalMessage }),
    },
  );
}
