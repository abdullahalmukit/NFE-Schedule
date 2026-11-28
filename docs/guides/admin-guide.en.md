# NFE Schedule — Admin guide

For department office staff who run NFE Schedule. Everything is done in the admin panel in a web browser; no one needs to touch the database or run scripts.

Open the web app, sign in with your Google account and choose **Admin** (or go to `/admin`). The menu on the left shows only the areas you may manage.

---

## 1. Before the semester starts

Do these once per semester, in this order.

1. **Settings → Semesters & time slots**: add the semester (start and end dates) and check the class time slots.
2. **Settings → Week**: the working days and the day names.
3. **Settings → Sign-in → Who can sign up**: the email domains that may register (or any email).
   - **"New accounts are active at once"**: on = anyone allowed can sign in at once; off = new accounts wait in **Users → Pending** until you **Approve** them. **Users** also sets an account to Active, Alumni or Disabled.
4. **Batches**: each batch with its sections and lab groups.
5. **Rooms**: every room with its type, floor and capacity.
6. **Faculty** and **Courses**: see the next section.

## 2. Faculty and courses from a file

1. Open **Faculty** (or **Courses**) → **Import from a file**.
2. Click **Download template**. It is pre-filled with every initial and code already in the system.
3. Fill it in Excel or Google Sheets and save as CSV or XLSX (JSON, DOCX and PDF also work).
4. Upload it, check the column matching, then look at the preview.
5. Fix or skip any rows marked invalid, then click **Apply**. Nothing changes before **Apply**.

A teacher's email in the faculty list links their Google account to their teacher record when they first sign in. Teachers then see their own teaching routine and can edit their phone, office room and consultation hours themselves.

## 3. Publishing the routine

1. **Routine → Upload new routine** and pick the department's routine `.docx`.
2. The import runs in steps: **Upload → Read tables → Fill missing details → Publish**.
3. In the review screen check the warnings (unknown initials or codes, clashes). Give the missing course titles and teachers if asked.
4. **Publish to students**: the dialog shows the changes per section compared with the version students see now, the effective date and whether to notify the students. Only the students whose classes changed are notified.

Students do not see anything before you press **Publish to students**.

**Small changes** (one room, one teacher): **Routine → Edit current routine**. Your changes stay in a draft until you publish it; **Discard draft** throws them away.

**Going back**: the version list on the Routine page has **Compare versions** and **Restore as** for older versions.

**One-day changes** (a class cancelled or moved on one date): **Routine → Class exceptions**. CRs and teachers can also post these from the phone.

## 4. Calendar

**Calendar → Add a day or range**: holidays, exam weeks, no-class days. Pick the batches if it does not apply to everyone. Students' routines and reminders follow the calendar.

## 5. Notices

**Notices**: write a notice, choose who it is for (the whole department, a batch, a section, a lab group or one course), pin it if it should stay on top, or delete it.

## 6. CRs

**CR requests**:

- **Pending**: students who applied. Check the section and the reason, then **Approve** or **Reject**.
- **Current CRs**: everyone who is CR now. **Revoke** ends a CR's access.
- **Assign a CR**: make a student CR without an application.

The rules (how many CRs per section, whether students may apply for another section, whether CR terms end with the semester) are in **Settings → CR rules**.

## 7. Reports from students

Students can tap **Report wrong information** on a class when something is wrong (room, time, teacher). In **Reports**:

1. Open a report and check the class (the link opens it in the routine).
2. Fix it in the routine if needed and publish.
3. Click **Mark fixed**, or **Dismiss** if nothing was wrong. The student sees the result.

## 8. New app versions

When there is a new APK: **App releases → Add release**. Upload the APK (or paste a link), enter the version, the notes and whether it is mandatory. Phones with an older version see "Update available"; a mandatory release blocks older versions until they update.

## 9. Admins and the audit log

- **Admins** (main admin only): invite people by email and tick the areas they may manage. Changes apply at once.
- **Audit log**: every admin action, with before and after values.

## 10. Good to know

- Phones keep the routine offline. They pick up changes at the next sync (when the app opens with internet, or in the background).
- Texts students see (notification texts, home cards, tabs) can be changed in **Settings** without a new app.
- If something looks wrong in the app, check the **Audit log** first, then the latest published version on the **Routine** page.
