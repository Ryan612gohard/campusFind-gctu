let currentUser = null;
let isSubmitting = false;
let pendingDeleteId = null;
let loadedItems = [];

async function initAuth() {
    const { data: { session } } = await supabaseClient.auth.getSession();
    currentUser = session ? session.user : null;

    const formMessage = document.getElementById("formMessage");
    const submitBtn = document.querySelector("#reportForm button[type='submit']");
    const loginLink = document.getElementById("loginLink");
    const registerLink = document.getElementById("registerLink");
    const logoutLink = document.getElementById("logoutLink");

    if (currentUser) {
        if (loginLink) loginLink.style.display = "none";
        if (registerLink) registerLink.style.display = "none";
        if (logoutLink) {
            logoutLink.style.display = "inline";
            logoutLink.addEventListener("click", async function (event) {
                event.preventDefault();
                await supabaseClient.auth.signOut();
                window.location.reload();
            });
        }
    } else {
        if (formMessage && submitBtn) {
            submitBtn.disabled = true;
            formMessage.textContent = "Please log in to submit a report.";
        }
    }

    await loadItems();
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function normalizeSearchText(value) {
    return String(value || "")
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .replace(/\b(a|an|the)\b/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function isOneTypoAway(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, edits = 0;

    while (i < a.length && j < b.length) {
        if (a[i] === b[j]) {
            i++;
            j++;
        } else {
            edits++;
            if (edits > 1) return false;
            if (a.length > b.length) i++;
            else if (b.length > a.length) j++;
            else { i++; j++; }
        }
    }
    return edits + (a.length - i) + (b.length - j) <= 1;
}

function matchesSearchQuery(item, rawQuery) {
    const query = normalizeSearchText(rawQuery);
    if (!query) return true;

    const searchableText = normalizeSearchText([
        item.title,
        item.name,
        item.description,
        item.location,
        item.type,
        item.status
    ].filter(Boolean).join(" "));

    if (searchableText.includes(query)) return true;

    const itemWords = searchableText.split(" ").filter(Boolean);
    const queryWords = query.split(" ").filter(Boolean);

    return queryWords.every((qWord) =>
        itemWords.some((iWord) =>
            iWord.includes(qWord) ||
            (qWord.length >= 4 && isOneTypoAway(qWord, iWord))
        )
    );
}

function renderEmptyState(searchText, filter) {
    const itemsList = document.getElementById("itemsList");
    if (!itemsList) return;

    const cleanQuery = (searchText || "").trim();
    const filterLabel = filter && filter !== "all" ? ` (${filter})` : "";
    const message = cleanQuery
        ? `No item matching "${escapeHtml(cleanQuery)}"${escapeHtml(filterLabel)} exists right now.`
        : `No items${escapeHtml(filterLabel)} have been reported yet.`;

    itemsList.innerHTML = `
        <div class="empty-state" role="status">
            <h3>Item doesn't exist</h3>
            <p>${message} Try another keyword, check the spelling, or clear your filters.</p>
            <button type="button" id="resetSearchBtn">Clear search &amp; filters</button>
        </div>
    `;

    const resetBtn = document.getElementById("resetSearchBtn");
    if (resetBtn) {
        resetBtn.addEventListener("click", clearSearch);
    }
}

function searchItems() {
    const searchInput = document.getElementById("searchInput");
    const filterSelect = document.getElementById("itemFilter");
    const itemsList = document.getElementById("itemsList");
    if (!itemsList) return;

    const searchText = searchInput ? searchInput.value.trim() : "";
    const filter = filterSelect ? filterSelect.value : "all";

    const filteredItems = loadedItems.filter((item) => {
        const matchesType = filter === "all" || filter === item.type;
        return matchesType && matchesSearchQuery(item, searchText);
    });

    itemsList.innerHTML = "";

    if (filteredItems.length === 0) {
        renderEmptyState(searchText, filter);
        return;
    }

    for (let i = 0; i < filteredItems.length; i++) {
        displayItem(filteredItems[i]);
    }
}

function setFilterAndSearch(type) {
    const searchInput = document.getElementById("searchInput");
    const filterSelect = document.getElementById("itemFilter");
    if (searchInput) searchInput.value = "";
    if (filterSelect) filterSelect.value = type;
    searchItems();
}

function clearSearch() {
    setFilterAndSearch("all");
}

function viewLostItems() {
    setFilterAndSearch("lost");
}

function viewFoundItems() {
    setFilterAndSearch("found");
}

async function addItem(event) {
    event.preventDefault();

    const message = document.getElementById("formMessage");
    const submitBtn = event.target.querySelector("button[type='submit']");

    if (isSubmitting) {
        message.textContent = "Please wait, your current report is still submitting...";
        return;
    }

    if (!currentUser) {
        message.textContent = "You must be logged in to submit a report.";
        return;
    }

    isSubmitting = true;
    const originalText = submitBtn ? submitBtn.textContent : "Submit Report";

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Submitting...";
    }

    try {
        const name = document.getElementById("itemName").value.trim();
        const description = document.getElementById("itemDescription").value.trim();
        const location = document.getElementById("itemLocation").value.trim();
        const type = document.getElementById("itemType").value;

        if (!name || !description || !location || !type) {
            message.textContent = "Please fill in all fields.";
            return;
        }

        if (name.length > 80 || description.length > 500 || location.length > 100) {
            message.textContent = "One or more fields exceed the allowed character limit.";
            return;
        }

        const imageInput = document.getElementById("itemImage");
        const file = imageInput && imageInput.files ? imageInput.files[0] : null;
        let imageUrl = null;

        const allowedTypes = ["image/png", "image/jpeg", "image/webp"];
        if (file && !allowedTypes.includes(file.type)) {
            message.textContent = "Only PNG, JPEG, or WebP images are allowed.";
            return;
        }

        if (file) {
            if (file.size > 2 * 1024 * 1024) {
                message.textContent = "Image must be 2 MB or smaller.";
                return;
            }

            const fileExt = file.name.split(".").pop();
            const filePath = `${currentUser.id}/${Date.now()}.${fileExt}`;

            message.textContent = "Uploading photo, please wait...";

            const { error: uploadError } = await supabaseClient.storage
                .from("item-images")
                .upload(filePath, file);

            if (uploadError) {
                message.textContent = "Image upload failed: " + uploadError.message;
                return;
            }

            const { data: publicUrlData } = supabaseClient.storage
                .from("item-images")
                .getPublicUrl(filePath);

            imageUrl = publicUrlData.publicUrl;
        }

        message.textContent = "Saving report, please wait...";

        const { error } = await supabaseClient
            .from("items")
            .insert([{
                user_id: currentUser.id,
                name: name,
                description: description,
                location: location,
                type: type,
                image_url: imageUrl
            }]);

        if (error) {
            message.textContent = "Error: " + error.message;
            return;
        }

        message.textContent = "Your item report has been submitted successfully!";
        document.getElementById("reportForm").reset();
        await loadItems();
    } finally {
        isSubmitting = false;
        if (submitBtn) {
            submitBtn.disabled = currentUser ? false : true;
            submitBtn.textContent = originalText;
        }
    }
}

function displayItem(item) {
    const newItem = document.createElement("div");
    newItem.className = "item saved-item";
    newItem.setAttribute("data-type", item.type);
    newItem.setAttribute("data-id", item.id);

    if (item.image_url) {
        const img = document.createElement("img");
        img.src = item.image_url;
        img.alt = item.name;
        img.style.width = "100%";
        img.style.height = "160px";
        img.style.objectFit = "cover";
        img.style.borderRadius = "6px";
        img.style.marginBottom = "10px";
        newItem.appendChild(img);
    }

    const heading = document.createElement("h3");
    heading.textContent = item.name;

    const descriptionText = document.createElement("p");
    descriptionText.textContent = "Description: " + item.description;

    const locationText = document.createElement("p");
    locationText.textContent = "Location: " + item.location;

    const statusText = document.createElement("p");
    statusText.textContent = "Status: " + item.type;

    const dateText = document.createElement("p");
    const formattedDate = new Date(item.created_at).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
    dateText.textContent = "Date Reported: " + formattedDate;

    newItem.append(heading, descriptionText, locationText, statusText, dateText);

    if (currentUser && item.user_id === currentUser.id) {
        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.textContent = "Delete Report";
        deleteButton.addEventListener("click", function () {
            deleteItem(item.id, deleteButton);
        });
        newItem.appendChild(deleteButton);
    }

    document.getElementById("itemsList").appendChild(newItem);
}

async function loadItems() {
    const { data, error } = await supabaseClient
        .from("items")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Failed to load items:", error.message);
        return;
    }

    loadedItems = data || [];
    searchItems();
}

async function deleteItem(id, buttonEl) {
    if (pendingDeleteId !== id) {
        pendingDeleteId = id;
        if (buttonEl) {
            buttonEl.textContent = "Click Again to Delete";
        }
        setTimeout(() => {
            if (pendingDeleteId === id) {
                pendingDeleteId = null;
                if (buttonEl) {
                    buttonEl.textContent = "Delete Report";
                }
            }
        }, 4000);
        return;
    }

    pendingDeleteId = null;

    const { data, error } = await supabaseClient
        .from("items")
        .delete()
        .eq("id", id)
        .select();

    if (error) {
        alert("Could not delete item: " + error.message);
        return;
    }

    if (!data || data.length === 0) {
        alert("Nothing was deleted. Check that you are logged in as the owner.");
        return;
    }

    await loadItems();
}

initAuth();