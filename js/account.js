/* Preferred branch, renewals, and holds. */
document.addEventListener("DOMContentLoaded", () => {
    const app = window.CPLPrototype;
    if (app.blocked) return;
    const { branchKey, holdsKey, getStorage, setStorage, readJSON, writeJSON, make, confirmAction, catalogue, formatLabels, params, pageBook, slugify } = app;
    /* ---------- Preferred / pickup branch ---------- */
    const preferredBranch = document.querySelector("#preferred-branch");
    const pickupBranch = document.querySelector("#pickup-branch");
    const branch = getStorage(branchKey);
    const markPreferredBranch = (select, value) => {
        if (!select) return;
        [...select.options].forEach((option) => {
            const name = option.textContent.replace(" · Preferred branch", "");
            option.textContent = option.value === value ? `${name} · Preferred branch` : name;
        });
    };
    if (preferredBranch) {
        if (branch) preferredBranch.value = branch;
        markPreferredBranch(pickupBranch, preferredBranch.value);
        preferredBranch.addEventListener("change", () => {
            setStorage(branchKey, preferredBranch.value);
            markPreferredBranch(pickupBranch, preferredBranch.value);
        });
    }
    if (pickupBranch) {
        const requestedBranch = params.get("branch");
        const preferred = preferredBranch?.value || branch;
        const initialBranch = requestedBranch && [...pickupBranch.options].some((option) => option.value === requestedBranch)
            ? requestedBranch : preferred;
        if (initialBranch && [...pickupBranch.options].some((option) => option.value === initialBranch)) pickupBranch.value = initialBranch;
        markPreferredBranch(pickupBranch, preferred || pickupBranch.value);
    }

    /* ---------- My Account: renewals ---------- */
    const renewDialog = document.querySelector("#renew-dialog");
    const renewalsKey = "cpl-renewed-items";
    const renewedItems = readJSON(renewalsKey, []);
    document.querySelectorAll("[data-renew-item]").forEach((item) => {
        const title = item.querySelector("h3")?.textContent.trim();
        if (item.dataset.eligible === "true" && renewedItems.includes(title)) {
            const dueDate = item.querySelector(".item-due-date");
            if (dueDate) dueDate.textContent = "Renewed · new due date in 3 weeks";
            const button = item.querySelector(".renew-item-button");
            if (button) { button.textContent = "Renewed"; button.disabled = true; }
        }
    });
    document.querySelector("[data-open-renew]")?.addEventListener("click", () => renewDialog?.showModal());
    renewDialog?.addEventListener("close", () => {
        if (renewDialog.returnValue !== "confirm") return;
        document.querySelectorAll('[data-renew-item][data-eligible="true"] .item-due-date').forEach((dueDate) => {
            dueDate.textContent = "Renewed · new due date in 3 weeks";
        });
        writeJSON(renewalsKey, [...new Set([...renewedItems, ...[...document.querySelectorAll('[data-renew-item][data-eligible="true"] h3')].map((heading) => heading.textContent.trim())])]);
        document.querySelectorAll('[data-renew-item][data-eligible="true"] .renew-item-button').forEach((button) => { button.textContent = "Renewed"; button.disabled = true; });
        const feedback = document.querySelector("#renew-feedback");
        if (feedback) feedback.textContent = "Eligible items renewed in this prototype. Items with another reader’s hold were skipped.";
    });
    document.querySelectorAll(".renew-item-button:not(:disabled)").forEach((button) => {
        button.addEventListener("click", () => {
            const dueDate = button.closest(".account-item-card")?.querySelector(".item-due-date");
            if (dueDate) dueDate.textContent = "Renewed · new due date in 3 weeks";
            const title = button.closest("[data-renew-item]")?.querySelector("h3")?.textContent.trim();
            if (title) writeJSON(renewalsKey, [...new Set([...readJSON(renewalsKey, []), title])]);
            button.textContent = "Renewed";
            button.disabled = true;
        });
    });

    /* ---------- Holds ---------- */
    // The account starts with one sample hold that is ready for pickup.
    const sampleHolds = [{ title: "Little Women", format: "book", branch: "Central Library", status: "ready", pickupBy: "Nov 2" }];
    const readHolds = () => readJSON(holdsKey, sampleHolds);
    const writeHolds = (holds) => writeJSON(holdsKey, holds);
    const queuePosition = { book: 3, ebook: 2, audiobook: 4 };

    // Place a Hold page
    const holdForm = document.querySelector("[data-hold-form]");
    if (holdForm) {
        const titleElement = document.querySelector(".hold-book-info h2");
        const authorElement = document.querySelector(".hold-book-author");
        const coverElement = document.querySelector(".hold-book-summary img");
        const saveButton = document.querySelector(".hold-book-summary [data-save-book]");
        if (titleElement) titleElement.textContent = pageBook.title;
        if (authorElement) authorElement.textContent = pageBook.author;
        if (coverElement) { coverElement.src = pageBook.image; coverElement.alt = `Cover of ${pageBook.title} by ${pageBook.author}`; }
        if (saveButton) { saveButton.dataset.bookTitle = pageBook.title; saveButton.dataset.bookAuthor = pageBook.author; }
        const title = pageBook.title;
        const formatSelect = document.querySelector("#hold-format");
        const requestedFormat = params.get("format");
        if (formatSelect && formatLabels[requestedFormat]) formatSelect.value = requestedFormat;
        document.querySelectorAll('.place-hold-main a[href="html/BookDetails.html"]').forEach((link) => {
            link.href = `html/BookDetails.html?book=${encodeURIComponent(pageBook.id)}`;
        });
        const confirmButton = document.querySelector("[data-confirm-hold]");
        const success = document.querySelector("[data-hold-success]");
        const successMessage = document.querySelector("[data-hold-success-message]");
        const formatText = document.querySelector("[data-hold-format]");
        const pickupFields = document.querySelector("[data-pickup-fields]");
        const savePreferredField = document.querySelector("[data-save-preferred-field]");
        const warning = document.querySelector("[data-format-warning]");
        const updateHoldOptions = () => {
            const format = formatSelect?.value || "";
            const digital = format === "ebook" || format === "audiobook";
            if (formatText) formatText.textContent = format ? formatLabels[format] : "Choose a format below";
            if (confirmButton) confirmButton.disabled = !format;
            if (warning) warning.hidden = Boolean(format);
            if (pickupFields) pickupFields.hidden = digital;
            if (savePreferredField) savePreferredField.hidden = digital;
            const eyebrow = document.querySelector("[data-pickup-eyebrow]");
            const heading = document.querySelector("#pickup-title");
            const description = document.querySelector("[data-pickup-description]");
            const intro = document.querySelector("[data-hold-intro]");
            if (eyebrow) eyebrow.textContent = "HOLD DETAILS";
            if (heading) heading.textContent = digital ? "Confirm your hold" : "Choose format and pickup branch";
            if (description) description.textContent = digital
                ? `${formatLabels[format]}s are borrowed online, so you don’t need a pickup branch.`
                : "Choose the format and branch for this hold. Your preferred branch is preselected; changing it here won’t change your saved preference.";
            if (intro) intro.textContent = digital
                ? `Confirm your ${formatLabels[format]} hold. No pickup needed.`
                : "Choose a format and pickup branch for this title.";
        };
        formatSelect?.addEventListener("change", updateHoldOptions);
        updateHoldOptions();

        const showSuccess = (hold, alreadyPlaced) => {
            if (alreadyPlaced && hold.status === "ready") {
                successMessage.innerHTML = `Your <strong>${hold.title}</strong> (${formatLabels[hold.format]}) is already ready for pickup at <strong>${hold.branch}</strong>. Pick it up by ${hold.pickupBy}.`;
            } else {
                const ready = hold.branch
                    ? `ready for pickup at <strong>${hold.branch}</strong>`
                    : `ready to ${hold.format === "ebook" ? "read" : "listen to"} online`;
                successMessage.innerHTML = `${alreadyPlaced ? "You already have a hold on" : ""} <strong>${hold.title}</strong> (${formatLabels[hold.format]})${alreadyPlaced ? "." : " is on hold."} You’re <strong>#${hold.position || 1} in line</strong>. We’ll email you when it’s ${ready}.`;
            }
            if (alreadyPlaced) success.querySelector(".hold-success-title").lastChild.textContent = " Already on hold";
            holdForm.hidden = true;
            success.hidden = false;
        };

        const initialFormat = formatSelect?.value || "";
        const existing = initialFormat && readHolds().find((hold) => hold.title === title && hold.format === initialFormat);
        if (existing) showSuccess(existing, true);

        confirmButton?.addEventListener("click", () => {
            const format = formatSelect?.value || "";
            if (!format) {
                if (warning) warning.hidden = false;
                formatSelect?.focus();
                return;
            }
            confirmButton.disabled = true; // prevents a double submit
            const isDigital = format === "ebook" || format === "audiobook";
            const holds = readHolds();
            const existingHold = holds.find((entry) => entry.title === title && entry.format === format);
            if (existingHold) {
                showSuccess(existingHold, true);
                success.focus();
                return;
            }
            const hold = {
                title, format,
                branch: isDigital ? "" : (pickupBranch?.value || "Central Library"),
                status: "waiting",
                position: queuePosition[format]
            };
            holds.push(hold);
            writeHolds(holds);
            if (!isDigital && document.querySelector("#save-preferred-branch")?.checked && pickupBranch?.value) {
                setStorage(branchKey, pickupBranch.value);
            }
            showSuccess(hold, false);
            success.focus();
        });
    }

    // My Account: Items on hold
    const holdList = document.querySelector("[data-hold-list]");
    function renderHolds() {
        if (!holdList) return;
        const holds = readHolds();
        holdList.innerHTML = "";
        const count = document.querySelector("[data-hold-count]");
        const countLabel = document.querySelector("[data-hold-count-label]");
        if (count) count.textContent = holds.length;
        if (countLabel) countLabel.textContent = holds.length === 1 ? "Item on hold" : "Items on hold";
        if (!holds.length) {
            holdList.innerHTML = '<p class="saved-empty-state">You have no items on hold. <a href="html/Browse.html">Browse the catalogue</a> to place one.</p>';
            return;
        }
        holds.forEach((hold) => {
            const facts = catalogue[hold.title] || {};
            const card = make("article", "account-item-card hold-item-card");
            const cover = make("img", "account-item-cover");
            cover.src = facts.image || "images/cover-placeholder.jpg";
            cover.alt = `Cover of ${hold.title}${facts.author ? ` by ${facts.author}` : ""}`;

            const info = make("div", "account-item-info");
            const pickup = make("p", "item-pickup-info");
            if (hold.branch) { pickup.append("Pickup at "); pickup.append(make("strong", "", hold.branch)); }
            else pickup.textContent = "Borrow online · no pickup needed";
            info.append(make("span", "format-tag", (formatLabels[hold.format] || "Book").toUpperCase()));
            const titleHeading = make("h3");
            const titleLink = make("a", "", hold.title);
            titleLink.href = `html/BookDetails.html?book=${encodeURIComponent(slugify(hold.title))}`;
            titleHeading.append(titleLink);
            info.append(titleHeading, make("p", "", facts.author || ""), pickup);

            const status = make("div", "hold-status");
            if (hold.status === "ready") {
                status.append(make("span", "hold-status-label", "Ready for pickup"), make("span", "", `Pick up by ${hold.pickupBy}`));
            } else {
                status.append(make("span", "hold-status-label is-waiting", "Waiting"), make("span", "", `#${hold.position} in line · we’ll email you`));
            }

            const cancel = make("button", "secondary-action", "Cancel hold");
            cancel.type = "button";
            cancel.addEventListener("click", async () => {
                const confirmed = await confirmAction({
                    title: "Cancel this hold?",
                    message: `Cancel the hold for ${hold.title}? You’ll lose your place in the queue.`,
                    confirmLabel: "Cancel hold",
                    cancelLabel: "Keep hold"
                });
                if (!confirmed) return;
                writeHolds(readHolds().filter((entry) => !(entry.title === hold.title && entry.format === hold.format)));
                renderHolds();
                const feedback = document.querySelector("#hold-feedback");
                if (feedback) feedback.textContent = `Hold on ${hold.title} (${formatLabels[hold.format]}) cancelled.`;
            });
            card.append(cover, info, status, cancel);
            holdList.append(card);
        });
    }
    renderHolds();

    function linkAccountBookCards() {
        document.querySelectorAll("[data-renew-item], .hold-item-card, .saved-book-card, .recent-book-card").forEach((card) => {
            const title = card.querySelector("h3")?.textContent.trim();
            if (!title || !catalogue[title]) return;
            const href = `html/BookDetails.html?book=${encodeURIComponent(slugify(title))}`;
            const heading = card.querySelector("h3");
            if (heading && !heading.querySelector("a")) {
                const link = make("a", "", title);
                link.href = href;
                heading.replaceChildren(link);
            }
            const image = card.querySelector("img");
            if (image && image.parentElement?.tagName !== "A") {
                const link = make("a", "account-cover-link");
                link.href = href;
                link.setAttribute("aria-label", `View ${title} details`);
                image.before(link);
                link.append(image);
            }
        });
        document.querySelectorAll(".account-item-info .item-due-date").forEach((dueDate) => {
            if (/\b\d+ days? left\b/i.test(dueDate.textContent)) dueDate.classList.add("is-due-soon");
        });
    }
    linkAccountBookCards();
});
