const registerForm = document.getElementById("registerForm");

if (registerForm) {
    registerForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const fullName = document.getElementById("fullName").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const message = document.getElementById("authMessage");
        const submitBtn = registerForm.querySelector("button[type='submit']");

        if (fullName.length < 2) {
            message.textContent = "Please enter your full name.";
            return;
        }

        if (password.length < 6) {
            message.textContent = "Password must be at least 6 characters.";
            return;
        }

        if (submitBtn) submitBtn.disabled = true;
        message.textContent = "Creating account...";

        const { data, error } = await supabaseClient.auth.signUp({
            email: email,
            password: password,
            options: {
                data: {
                    full_name: fullName
                }
            }
        });

        if (submitBtn) submitBtn.disabled = false;

        if (error) {
            message.textContent = "Error: " + error.message;
        } else {
            message.textContent = "Account created! You can now log in.";
            registerForm.reset();
        }
    });
}

const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const email = document.getElementById("loginEmail").value.trim();
        const password = document.getElementById("loginPassword").value;
        const message = document.getElementById("loginMessage");
        const submitBtn = loginForm.querySelector("button[type='submit']");

        if (submitBtn) submitBtn.disabled = true;
        message.textContent = "Signing in...";

        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email: email,
            password: password
        });

        if (error) {
            message.textContent = "Error: " + error.message;
            if (submitBtn) submitBtn.disabled = false;
            return;
        }

        message.textContent = "Login successful! Redirecting...";
        window.location.replace("index.html");
    });
}

function bindPasswordToggle(buttonId, inputId) {
    const toggleBtn = document.getElementById(buttonId);
    const input = document.getElementById(inputId);

    if (!toggleBtn || !input) return;

    toggleBtn.addEventListener("click", function () {
        const isHidden = input.type === "password";
        input.type = isHidden ? "text" : "password";
        const label = isHidden ? "Hide password" : "Show password";
        toggleBtn.setAttribute("aria-label", label);
        toggleBtn.setAttribute("title", label);
        toggleBtn.classList.toggle("is-visible", isHidden);
    });
}

bindPasswordToggle("toggleLoginPassword", "loginPassword");
bindPasswordToggle("toggleRegisterPassword", "password");