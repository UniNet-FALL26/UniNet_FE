# UniNet – Toast Message Catalog (English)

**Source:** UniNet_FE, commit f904e44, reviewed December 22, 2026. This English edition preserves all 286 entries, including their original MSG-IDs and types (25 Success, 261 Error). MSG-IDs are documentation identifiers rather than backend or toast store IDs.

**Scope:** toast.success, toast.error, ActionFeedback, reportApiFailure, apiRequest / apiMultipartRequest, and error mappings that may reach a toast. Alert.alert, system notifications, banners, inline-only field errors, and simulated test messages are excluded. Error mappings and fallback branches represent possible source-level behavior; a particular screen may disable feedback. Known disabled or legacy branches are identified. This is a static source review, not confirmation that every branch has executed.

**Translation note:** The Message column contains English translations of the Vietnamese strings in the original source. It does not imply that the production UI currently displays English. IDs remain unchanged even when two distinct Vietnamese messages translate to the same English wording. Braced placeholders denote dynamic or aggregated text; the server may return further runtime messages.

| MSG-ID | Type | Message | Description |
|---|---|---|---|
| MSG-001 | Success | The campaign has been updated and resubmitted for review. | A partner successfully updates and resubmits an advertising campaign for review. |
| MSG-002 | Success | The refund request has been submitted successfully. | A partner successfully submits an advertising refund request. |
| MSG-003 | Success | The job posting has been updated. | A job posting is successfully updated or republished. |
| MSG-004 | Success | The job posting has been published. | A new job posting is successfully published. |
| MSG-005 | Success | The job posting has been saved. You can continue editing it here. | A job posting draft is successfully saved. |
| MSG-006 | Success | The partner profile has been updated. | A partner profile is successfully updated. |
| MSG-007 | Success | The partner profile image has been saved. | A partner avatar or cover image is successfully saved. |
| MSG-008 | Success | The profile has been saved. | A career profile or CV is successfully saved; also the default successful mutation feedback for /profile or /portfolio. |
| MSG-009 | Success | An administrator will review your partner account verification application. | A partner verification application is successfully submitted. |
| MSG-010 | Success | The link has been copied. | A community post link is copied to the clipboard on the web. |
| MSG-011 | Success | The comment report has been submitted. Thank you for helping build a respectful and safer UniNet community! | A comment report is successfully submitted; success override in community.service.ts. |
| MSG-012 | Success | The project specialization has been updated. | A project specialization is successfully updated. |
| MSG-013 | Success | Draft saved | An external project application is saved as a draft but not yet confirmed. |
| MSG-014 | Success | Your password has been changed. Please sign in again using your new password. | The account password is successfully changed. |
| MSG-015 | Success | Unable to complete the action. Please check the information and try again. | ActionFeedback may use this fallback with the Success type if the message fails filtering. This defensive branch is not confirmed to occur with the current fixed success messages. |
| MSG-016 | Success | {API message} | Displayed when response.message passes readableApiMessage and success feedback is enabled (api-feedback.ts). |
| MSG-017 | Success | Login successful. | Defined in apiSuccessMessage. Current password and Google sign-in calls set feedback.success=false, so they do not emit this toast. |
| MSG-018 | Success | Account registration successful. | Successful student or partner registration; fallback when the API provides no suitable message (api-feedback.ts). |
| MSG-019 | Success | The partner profile has been updated. | Successful mutation of /profile/partner (api-feedback.ts). |
| MSG-020 | Success | Profile display settings have been updated. | Successful mutation of /profile/...display (api-feedback.ts). |
| MSG-021 | Success | Likes have been updated. | Successful mutation of /react or /favorite when feedback is enabled (api-feedback.ts). |
| MSG-022 | Success | Saved posts have been updated. | Successful mutation of /bookmark when feedback is enabled (api-feedback.ts). |
| MSG-023 | Success | All notifications have been marked as read. | Defined in apiSuccessMessage; notifications.service passes feedback:false, so the current readAll call does not emit this toast. |
| MSG-024 | Success | The notification has been marked as read. | Defined in apiSuccessMessage; notifications.service passes feedback:false, so the current read call does not emit this toast. |
| MSG-025 | Success | Successfully {action} {subject}. | Mutation fallback: DELETE = deleted, POST = submitted, other methods = updated; the subject depends on the endpoint. |
| MSG-026 | Error | The campaign title cannot be empty. | The campaign title is empty during form validation (first error). |
| MSG-027 | Error | The title must not exceed 255 characters. | The campaign title exceeds the character limit. |
| MSG-028 | Error | The detailed content cannot be empty. | The campaign content is empty during form validation (first error). |
| MSG-029 | Error | The destination URL cannot be empty. | The destination URL is missing. |
| MSG-030 | Error | The destination URL must start with http:// or https:// | The destination URL is invalid or uses an unsupported protocol. |
| MSG-031 | Error | Unable to upload the file. Please try again. | File selection fails during campaign creation or editing, with no Error.message available; also the fallback when attaching a file in the community composer fails. |
| MSG-032 | Error | You have not made any changes to the campaign. | An attempt is made to submit campaign edits without changing any information. |
| MSG-033 | Error | Please enter the title, content, and destination URL. | Required fields are missing when updating a campaign. |
| MSG-034 | Error | Unable to update the campaign. Please try again. | A local error occurs while updating a campaign; reportApiFailure fallback. |
| MSG-035 | Error | Please enter a reason for requesting a refund. | The refund reason is empty. |
| MSG-036 | Error | Unable to submit the refund request. | Fallback when submitting an advertising refund request fails. |
| MSG-037 | Error | {cleanMessage} | Refund error; prioritizes the payload message, parsed JSON error, or cause.message. |
| MSG-038 | Error | Please enter the title and content. | The campaign title or content is missing when proceeding to the next step. |
| MSG-039 | Error | Unable to create a campaign draft. | A campaign draft cannot be created. |
| MSG-040 | Error | Unable to save campaign information. | Local fallback when saving campaign information fails. |
| MSG-041 | Error | Please select an advertising package and accept the terms. | An advertising package has not been selected or the terms have not been accepted. |
| MSG-042 | Error | Unable to generate a payment link. Please retry payment from the campaign list. | Payment initialization succeeds without returning a payment link. |
| MSG-043 | Error | Unable to process the request. Please try again. | Local fallback when processing a payment request fails. |
| MSG-044 | Error | No payment link was received. | Retrying campaign payment returns no payment URL. |
| MSG-045 | Error | Payment initialization failed. | Local fallback when initializing payment fails. |
| MSG-046 | Error | The administrators are reviewing the campaign manually. You can request a refund if it is rejected or after {unlockTimeText}. | A refund is requested before it is permitted; the unlock time is inserted dynamically. |
| MSG-047 | Error | The skill name must not exceed 100 characters. | A job skill name exceeds the character limit or is invalid. |
| MSG-048 | Error | {publishError} Your content has been saved as a draft so you can continue editing. | Publishing the job posting fails, but the draft is saved automatically. |
| MSG-049 | Error | {cause.message or Please try again.} Your content remains on the screen. | Saving a job posting draft fails; the entered data is retained. |
| MSG-050 | Error | {reason} Your content remains on the screen. | The draft cannot be saved; the entered data is retained. |
| MSG-051 | Error | {reason} Unable to save the draft automatically: {draftCause.message or Please try again.} Your content remains on the screen. | Publishing fails and the job posting draft cannot be saved automatically. |
| MSG-052 | Error | {List of input validation errors separated by line breaks} | Multiple validation errors are combined into one toast from validateFields when saving or publishing a job posting, or from Object.values(errors) when updating a partner profile. |
| MSG-053 | Error | Please try again. | Fallback when saving or selecting a partner profile image or submitting partner verification fails. |
| MSG-054 | Error | Unable to open the photo library. | Fallback when opening the photo library fails. |
| MSG-055 | Error | Unable to save the profile. Please try again. | Fallback when saving a career profile fails. |
| MSG-056 | Error | Unable to open the link. Please try again. | A link in an assessor profile cannot be opened. |
| MSG-057 | Error | Unable to open the link. | A link in a partner profile cannot be opened. |
| MSG-058 | Error | Invalid link. | A partner profile URL is invalid or does not use HTTP(S). |
| MSG-059 | Error | Unable to save the image at this time. Please try again. | A partner image is being saved while its state is unavailable or another save is in progress. |
| MSG-060 | Error | Unable to select an image. Please try again. | Fallback when selecting a partner profile image fails. |
| MSG-061 | Error | Unable to save the image. Please try again. | Fallback when saving a partner profile image fails. |
| MSG-062 | Error | Unable to remove the background. Please try again. | Fallback when processing a portrait image fails. |
| MSG-063 | Error | Unable to upload the image. Please try again. | Fallback when uploading a profile image fails. |
| MSG-064 | Error | Unable to upload the image to Cloudinary. Please try again. | Fallback when confirming a background-removed portrait image fails. |
| MSG-065 | Error | The tax identification number must not exceed 50 characters. | The partner tax identification number exceeds the character limit. |
| MSG-066 | Error | The representative's name must not exceed 255 characters. | The partner representative's name exceeds the character limit. |
| MSG-067 | Error | Please add at least one verification document. | No partner verification document has been provided. |
| MSG-068 | Error | There are {document count} documents to review. Errors are listed below each document. | One or more partner verification documents are invalid. |
| MSG-069 | Error | Please select the document again. | No valid File object is provided when submitting partner verification. |
| MSG-070 | Error | Unable to submit the verification request. Please try again. | Fallback when submitting student verification fails. |
| MSG-071 | Error | Please select the verification document again. | No actual file is available when submitting student verification on the web. |
| MSG-072 | Error | No valid verification status was received. Please try again. | The response after student verification submission has an invalid structure. |
| MSG-073 | Error | Unable to open the post. | Fallback when opening a community post fails. |
| MSG-074 | Error | Unable to delete the post. | Fallback when deleting a community post fails. |
| MSG-075 | Error | Unable to save the post. | Fallback when saving a post in the community feed fails. |
| MSG-076 | Error | Unable to submit the post report. | Fallback when reporting a community post fails. |
| MSG-077 | Error | Unable to like the post. | Fallback when liking a post in the community feed fails. |
| MSG-078 | Error | Unable to open the profile. | Fallback when opening a post author's profile fails. |
| MSG-079 | Error | Unable to like the post. | Fallback when liking a post on a community profile page fails. |
| MSG-080 | Error | Unable to save the post. | Fallback when saving a post on a community profile page fails. |
| MSG-081 | Error | Unable to update likes. | Fallback when updating likes on a partner profile fails. |
| MSG-082 | Error | Unable to update the post's saved status. | Fallback when saving or unsaving a post on a partner profile fails. |
| MSG-083 | Error | Unable to publish the post. Please try again. | Fallback when publishing a community post fails. |
| MSG-084 | Error | Unable to select an image. Please try again. | Fallback when selecting an image while editing a post fails. |
| MSG-085 | Error | The post must contain text or at least one image. | An attempt is made to update a post without any text or images. |
| MSG-086 | Error | Unable to update the post. Please try again. | Fallback when editing a community post fails. |
| MSG-087 | Error | Unable to share the link. | Fallback when sharing a link fails, excluding user cancellation. |
| MSG-088 | Error | Unable to mark the notification as read. Please try again. | Fallback when marking a notification as read fails; the optimistic update is rolled back. |
| MSG-089 | Error | No valid uploaded file was received. Please try again. | Uploading a task report document returns missing or invalid data. |
| MSG-090 | Error | {cause.message} | Direct runtime or API error from advertising, image uploads, profiles, verification, community, or notifications; readableApiMessage filtering depends on the caller. |
| MSG-091 | Error | Unable to complete the action. Please check the information and try again. | ActionFeedback replaces a string that fails readableApiMessage filtering; the type follows the caller and is generally Error. |
| MSG-092 | Error | Please enter the job posting title. | Job posting: invalid title field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-093 | Error | The title must not exceed 255 characters. | Job posting: invalid title field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-094 | Error | Please enter the work location. | Job posting: invalid location field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-095 | Error | The location must not exceed 255 characters. | Job posting: invalid location field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-096 | Error | Please enter a description. | Job posting: invalid description field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-097 | Error | The description must not exceed 20,000 characters. | Job posting: invalid description field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-098 | Error | Please select a work arrangement. | Job posting: invalid workMode field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-099 | Error | Please select an employment type. | Job posting: invalid employmentType field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-100 | Error | Please enter the job field. | Job posting: invalid jobField field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-101 | Error | The job field must not exceed 150 characters. | Job posting: invalid jobField field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-102 | Error | Please select a valid application deadline. | Job posting: invalid deadline field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-103 | Error | Please select both the application opening date and time. | Job posting: invalid startAt field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-104 | Error | Please select an opening date and time at least 5 minutes from now. | Job posting: invalid startAt field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-105 | Error | The application deadline must be after the application opening date. | Job posting: invalid deadline field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-106 | Error | The minimum salary must be at least VND 1,000,000 per month. | Job posting: invalid salary field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-107 | Error | The maximum salary must be at least VND 1,000,000 per month. | Job posting: invalid salaryMax field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-108 | Error | The minimum salary exceeds the supported limit. | Job posting: invalid salary field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-109 | Error | The maximum salary exceeds the supported limit. | Job posting: invalid salaryMax field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-110 | Error | The minimum salary must be less than or equal to the maximum salary. | Job posting: invalid salary field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-111 | Error | Up to 50 requirement lines are allowed, with a maximum of 2,000 characters per line. | Job posting: invalid requirements field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-112 | Error | Up to 50 project field entries are allowed, with a maximum of 255 characters per entry. | Job posting: invalid projectAreas field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-113 | Error | Each job posting can include up to 100 skills. | Job posting: invalid skills field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). Adding more than 100 skills also triggers a separate formNotice toast. |
| MSG-114 | Error | Each job posting can include up to 30 benefits. | Job posting: invalid benefits field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-115 | Error | Each benefit requires a title (maximum 255 characters) and a description (maximum 2,000 characters). | Job posting: invalid benefits field; may be combined with other validation errors in one toast (src/app/(company)/create.tsx). |
| MSG-116 | Error | Please enter the organization name. | Partner profile: invalid companyName field; may be combined with other validation errors in one toast (src/app/(company)/profile.tsx). |
| MSG-117 | Error | The organization name must not exceed 255 characters. | Partner profile: invalid companyName field; may be combined with other validation errors in one toast (src/app/(company)/profile.tsx). |
| MSG-118 | Error | The industry must not exceed 150 characters. | Partner profile: invalid industry field; may be combined with other validation errors in one toast (src/app/(company)/profile.tsx). |
| MSG-119 | Error | The contact email must not exceed 255 characters. | Partner profile: invalid contactEmail field; may be combined with other validation errors in one toast (src/app/(company)/profile.tsx). |
| MSG-120 | Error | The contact email has an invalid format. | Partner profile: invalid contactEmail field; may be combined with other validation errors in one toast (src/app/(company)/profile.tsx). General API error mapping: INVALID_PORTFOLIO_EMAIL. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-121 | Error | The phone number must not exceed 30 characters. | Partner profile: invalid phone field; may be combined with other validation errors in one toast (src/app/(company)/profile.tsx). |
| MSG-122 | Error | The phone number may contain only digits and the symbols + ( ) . -, and must contain 7 to 15 digits. | Partner profile: invalid phone field; may be combined with other validation errors in one toast (src/app/(company)/profile.tsx). |
| MSG-123 | Error | The address must not exceed 2,000 characters. | Partner profile: invalid address field; may be combined with other validation errors in one toast (src/app/(company)/profile.tsx). |
| MSG-124 | Error | A maximum of 10 website links is allowed. | Partner profile: invalid websites field; may be combined with other validation errors in one toast (src/app/(company)/profile.tsx). |
| MSG-125 | Error | Each website link must not exceed 2,048 characters. | Partner profile: invalid websites field; may be combined with other validation errors in one toast (src/app/(company)/profile.tsx). |
| MSG-126 | Error | Each link must be a valid HTTP or HTTPS URL. | Partner profile: invalid websites field; may be combined with other validation errors in one toast (src/app/(company)/profile.tsx). |
| MSG-127 | Error | Please allow access to the photo library to select an image. | Selecting profile, advertising, or community images requires photo library permission (src/utils/profile-image-picker.ts); image file validation before upload (src/utils/image-picker.ts). The error reaches the toast when feedback is enabled or the caller passes it to ActionFeedback. |
| MSG-128 | Error | Please select an image no larger than 5 MB. | Image file validation before upload (src/utils/image-picker.ts). The error reaches the toast when feedback is enabled or the caller passes it to ActionFeedback. |
| MSG-129 | Error | Please select a JPG, PNG, or WebP image. | Image file validation before upload (src/utils/image-picker.ts). The error reaches the toast when feedback is enabled or the caller passes it to ActionFeedback. |
| MSG-130 | Error | No valid uploaded image was received. Please try again. | Profile image upload (src/services/image.service.ts). The error reaches the toast when feedback is enabled or the caller passes it to ActionFeedback. |
| MSG-131 | Error | No valid background-removed image was received. Please try again. | Background removal or saving the processed image (src/services/background-removal.service.ts). The error reaches the toast when feedback is enabled or the caller passes it to ActionFeedback. |
| MSG-132 | Error | No valid Cloudinary image was received. Please try again. | Background removal or saving the processed image (src/services/background-removal.service.ts). The error reaches the toast when feedback is enabled or the caller passes it to ActionFeedback. |
| MSG-133 | Error | Your session has expired. Please sign in again. | API client/session management (src/services/api.ts). The error reaches the toast when feedback is enabled or the caller passes it to ActionFeedback. General API error mapping: REFRESH_TOKEN_EXPIRED. Displayed only when feedback is enabled (src/utils/api-feedback.ts). Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:78). Displayed only if feedback is enabled. HTTP 401 outside /auth/login when no specific message/code is provided. |
| MSG-134 | Error | Your session has changed. Please try again. | API client/session management (src/services/api.ts). The error reaches the toast when feedback is enabled or the caller passes it to ActionFeedback. |
| MSG-135 | Error | The service has not been configured. Please try again later. | API client/session management (src/services/api.ts). The error reaches the toast when feedback is enabled or the caller passes it to ActionFeedback. |
| MSG-136 | Error | Unable to connect. Please check your network and try again. | API client/session management (src/services/api.ts). The error reaches the toast when feedback is enabled or the caller passes it to ActionFeedback. |
| MSG-137 | Error | Invalid session refresh response. Please try again. | API client/session management (src/services/api.ts). The error reaches the toast when feedback is enabled or the caller passes it to ActionFeedback. |
| MSG-138 | Error | Enter your full name as shown on your identification document (2–255 characters). | Student verification: data is revalidated by the service during submission; ordinary pre-submit errors appear inline, and a toast appears only if an error is thrown during submission. |
| MSG-139 | Error | Enter the name of your university or college (2–255 characters). | Student verification: data is revalidated by the service during submission; ordinary pre-submit errors appear inline, and a toast appears only if an error is thrown during submission. |
| MSG-140 | Error | The student ID must contain 3–50 letters, digits, or the characters . _ / -. | Student verification: data is revalidated by the service during submission; ordinary pre-submit errors appear inline, and a toast appears only if an error is thrown during submission. |
| MSG-141 | Error | Select a non-empty file no larger than 5 MB. | Student verification: data is revalidated by the service during submission; ordinary pre-submit errors appear inline, and a toast appears only if an error is thrown during submission. |
| MSG-142 | Error | Only JPG, PNG, or PDF verification documents are supported. | Student verification: data is revalidated by the service during submission; ordinary pre-submit errors appear inline, and a toast appears only if an error is thrown during submission. |
| MSG-143 | Error | The current password is incorrect. | General API error mapping: INVALID_CURRENT_PASSWORD. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-144 | Error | The password must contain 8 to 1,024 characters, including at least one letter and one digit. | General API error mapping: INVALID_PASSWORD. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-145 | Error | The password confirmation does not match. | General API error mapping: PASSWORD_MISMATCH. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-146 | Error | This account cannot change its UniNet password. | General API error mapping: LOCAL_PASSWORD_UNAVAILABLE. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-147 | Error | Your sign-in information has changed. Please sign in again and retry. | General API error mapping: PASSWORD_CHANGE_CONFLICT. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-148 | Error | This email address is already in use. Please use a different email address. | General API error mapping: EMAIL_ALREADY_EXISTS. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-149 | Error | Your account has not been activated. Please check your confirmation email. | General API error mapping: ACCOUNT_PENDING. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-150 | Error | Your account has been locked. Please contact support. | General API error mapping: ACCOUNT_SUSPENDED. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-151 | Error | This account could not be found. | General API error mapping: ACCOUNT_NOT_FOUND. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-152 | Error | The user profile could not be found. | General API error mapping: PROFILE_NOT_FOUND. Displayed only when feedback is enabled (src/utils/api-feedback.ts). Project/assessment error mapping: PROFILE_NOT_FOUND. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-153 | Error | The display name is invalid. Please check it again. | General API error mapping: INVALID_NAME. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-154 | Error | The username is invalid or already in use. | General API error mapping: INVALID_NICKNAME. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-155 | Error | Please select a valid partner type. | General API error mapping: INVALID_PARTNER_TYPE. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-156 | Error | The link must start with http:// or https://. | General API error mapping: INVALID_PORTFOLIO_URL. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-157 | Error | Years of experience must be between 0 and 80. | General API error mapping: INVALID_EXPERIENCE. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-158 | Error | A skill has changed or no longer exists. Please select it again. | General API error mapping: INVALID_SKILL_REFERENCE. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-159 | Error | This skill is already on the list. | General API error mapping: DUPLICATE_SKILL. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-160 | Error | Your verification application is pending review. You do not need to resubmit it. | General API error mapping: VERIFICATION_ALREADY_PENDING. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-161 | Error | The organization has already been verified. | General API error mapping: PARTNER_ALREADY_VERIFIED. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-162 | Error | Please provide all required verification documents. | General API error mapping: INVALID_VERIFICATION_DOCUMENTS. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-163 | Error | The verification document is invalid. Please select the file again. | General API error mapping: INVALID_VERIFICATION_DOCUMENT. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-164 | Error | Please complete your student profile before continuing. | General API error mapping: STUDENT_PROFILE_REQUIRED. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-165 | Error | Google sign-in is currently unavailable. Please use your email and password. | General API error mapping: GOOGLE_NOT_CONFIGURED. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-166 | Error | Google sign-in is only available to students. Partner and staff accounts must use email and password. | General API error mapping: GOOGLE_STUDENT_ONLY. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-167 | Error | Unable to verify your Google account. Please sign in again. | General API error mapping: INVALID_GOOGLE_TOKEN. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-168 | Error | Your session is no longer valid. Please sign in again. | General API error mapping: INVALID_REFRESH_TOKEN. Displayed only when feedback is enabled (src/utils/api-feedback.ts). |
| MSG-169 | Error | Please enter a score for every assessment criterion. | Project/assessment error mapping: CRITERION_SCORE_REQUIRED. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-170 | Error | Scores must be between 0 and 100, with up to two decimal places. | Project/assessment error mapping: INVALID_CRITERION_SCORE. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-171 | Error | Please enter a comment for each criterion, with a maximum of 4,000 characters. | Project/assessment error mapping: INVALID_CRITERION_REASON. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-172 | Error | Please select Pass or Fail for every mandatory condition. | Project/assessment error mapping: CONDITION_DECISION_REQUIRED. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-173 | Error | Please enter a reason for each mandatory condition, with a maximum of 4,000 characters. | Project/assessment error mapping: INVALID_CONDITION_REASON. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-174 | Error | The system calculates the result based on scores and mandatory conditions. Please reload the form. | Project/assessment error mapping: REPORT_OUTCOME_MISMATCH. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-175 | Error | This time range overlaps with previously registered availability. | Project/assessment error mapping: AVAILABILITY_OVERLAP. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-176 | Error | A slot within this time range is currently held, confirmed, or assigned. | Project/assessment error mapping: AVAILABILITY_IN_USE. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-177 | Error | This slot is invalid. Please select another from the available slots. | Project/assessment error mapping: INVALID_MEETING_SLOT. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-178 | Error | This slot is fully booked or conflicts with your schedule. Please select another slot. | Project/assessment error mapping: MEETING_SLOT_UNAVAILABLE. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-179 | Error | The project name must contain 1 to 255 characters. | Project/assessment error mapping: INVALID_TITLE. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-180 | Error | The project field must contain 1 to 255 characters. | Project/assessment error mapping: INVALID_FIELD. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-181 | Error | The project description must contain 1 to 2,000 characters. | Project/assessment error mapping: INVALID_DESCRIPTION. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-182 | Error | The expected number of members must be between 2 and 10. | Project/assessment error mapping: INVALID_MEMBER_TARGET. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-183 | Error | The recruitment deadline must be in the future. | Project/assessment error mapping: INVALID_DEADLINE. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-184 | Error | The expected completion date must be in the future. | Project/assessment error mapping: INVALID_EXPECTED_OUTPUT. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-185 | Error | The total number of positions must equal the expected number of members minus one (the project creator). | Project/assessment error mapping: INVALID_ROLE_REQUIREMENTS_TOTAL. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-186 | Error | The role name must contain 1 to 100 characters. | Project/assessment error mapping: INVALID_ROLE_NAME. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-187 | Error | The number of openings for each role must be greater than zero. | Project/assessment error mapping: INVALID_ROLE_QUANTITY. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-188 | Error | Role requirements cannot be empty. | Project/assessment error mapping: INVALID_ROLE_REQUIREMENTS. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-189 | Error | You have reached the limit on projects you can lead simultaneously. | Project/assessment error mapping: PROJECT_LIMIT_REACHED. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-190 | Error | The project is undergoing assessment. You can edit it after the request is completed. | Project/assessment error mapping: PROJECT_VERIFICATION_IN_PROGRESS. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-191 | Error | The project could not be found. | Project/assessment error mapping: PROJECT_NOT_FOUND. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-192 | Error | Please select a specialization for the project. | Project/assessment error mapping: SPECIALIZATION_REQUIRED. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-193 | Error | Please select an active specialization. | Project/assessment error mapping: INVALID_SPECIALIZATION. Displayed only when feedback is enabled (src/services/project-errors.ts). Project/assessment error mapping: SPECIALIZATION_INACTIVE. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-194 | Error | The specialization cannot be changed after an assessment request has been created for the project. | Project/assessment error mapping: SPECIALIZATION_LOCKED. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-195 | Error | The data has just been updated. Please reload and try again. | Project/assessment error mapping: SPECIALIZATION_CONFLICT. Displayed only when feedback is enabled (src/services/project-errors.ts). Project/assessment error mapping: CONCURRENT_MODIFICATION. Displayed only when feedback is enabled (src/services/project-errors.ts). Project/assessment error mapping: PROJECT_CONFLICT. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-196 | Error | The project is under moderation. Please try again later. | Project/assessment error mapping: MODERATION_IN_PROGRESS (legacy moderation branch still present in the source; reachability in current workflows is unverified). Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-197 | Error | The project has already undergone its initial moderation review. | Project/assessment error mapping: MODERATION_ALREADY_EXISTS (legacy moderation branch still present in the source; reachability in current workflows is unverified). Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-198 | Error | Invalid recruitment status. | Project/assessment error mapping: INVALID_RECRUITMENT_STATUS. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-199 | Error | Invalid project status. | Project/assessment error mapping: INVALID_PROJECT_STATUS. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-200 | Error | Only expired projects with no members can be deleted. | Project/assessment error mapping: CANNOT_DELETE_PROJECT. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-201 | Error | The project has not undergone its initial moderation review. | Project/assessment error mapping: INITIAL_MODERATION_REQUIRED (legacy moderation branch still present in the source; reachability in current workflows is unverified). Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-202 | Error | The project is awaiting moderator review. | Project/assessment error mapping: MODERATION_AWAITING_REVIEW (legacy moderation branch still present in the source; reachability in current workflows is unverified). Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-203 | Error | Please edit the project content before resubmitting it for review. | Project/assessment error mapping: INVALID_RESUBMISSION (legacy moderation branch still present in the source; reachability in current workflows is unverified). Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-204 | Error | The project has no moderation result yet. | Project/assessment error mapping: MODERATION_NOT_FOUND (legacy moderation branch still present in the source; reachability in current workflows is unverified). Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-205 | Error | The role must contain 1 to 150 characters. | Project/assessment error mapping: INVALID_ROLE. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-206 | Error | The invitee's profile could not be found. | Project/assessment error mapping: INVITEE_NOT_FOUND. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-207 | Error | You cannot invite yourself to the project. | Project/assessment error mapping: CANNOT_INVITE_SELF. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-208 | Error | The project is no longer recruiting members. | Project/assessment error mapping: RECRUITMENT_CLOSED. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-209 | Error | The project has reached its maximum number of members. | Project/assessment error mapping: PROJECT_FULL. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-210 | Error | The project is not recruiting for this position. | Project/assessment error mapping: ROLE_NOT_REQUIRED. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-211 | Error | This position has reached its maximum number of members. | Project/assessment error mapping: PROJECT_ROLE_FULL. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-212 | Error | This position is already full. | Project/assessment error mapping: POSITION_FULL. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-213 | Error | The user is already a member of the project. | Project/assessment error mapping: ALREADY_PROJECT_MEMBER. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-214 | Error | The invitee already has a pending invitation to join the project. | Project/assessment error mapping: INVITATION_EXISTS. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-215 | Error | The data has changed. Please try again. | Project/assessment error mapping: INVITATION_CONFLICT. Displayed only when feedback is enabled (src/services/project-errors.ts). Project/assessment error mapping: JOIN_REQUEST_CONFLICT. Displayed only when feedback is enabled (src/services/project-errors.ts). Project/assessment error mapping: MEMBER_CONFLICT. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-216 | Error | The project invitation could not be found. | Project/assessment error mapping: INVITATION_NOT_FOUND. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-217 | Error | Only pending invitations can be processed. | Project/assessment error mapping: INVALID_INVITATION_STATE. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-218 | Error | You cannot submit a join request or accept an invitation to a project you created. | Project/assessment error mapping: CANNOT_JOIN_OWN_PROJECT. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-219 | Error | You already have an unprocessed join request | Project/assessment error mapping: JOIN_REQUEST_EXISTS. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-220 | Error | The project join request could not be found. | Project/assessment error mapping: JOIN_REQUEST_NOT_FOUND. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-221 | Error | Only join requests awaiting approval can be processed. | Project/assessment error mapping: INVALID_JOIN_REQUEST_STATE. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-222 | Error | The project creator cannot be removed from the team. | Project/assessment error mapping: CANNOT_KICK_CREATOR. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-223 | Error | The project creator cannot leave the project. | Project/assessment error mapping: CREATOR_CANNOT_LEAVE. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-224 | Error | The project member could not be found. | Project/assessment error mapping: MEMBER_NOT_FOUND. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-225 | Error | Only active members can leave or be removed from the project. | Project/assessment error mapping: INVALID_MEMBER_STATE. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-226 | Error | The page number must be greater than zero, and the page size must be between 1 and 100. | Project/assessment error mapping: INVALID_PAGINATION. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-227 | Error | This moderation review is no longer pending, has already been processed, or has been superseded. | Project/assessment error mapping: INVALID_MODERATION_STATE (legacy moderation branch still present in the source; reachability in current workflows is unverified). Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-228 | Error | Please enter a note explaining why the project was rejected. | Project/assessment error mapping: REVIEW_NOTE_REQUIRED (legacy moderation branch still present in the source; reachability in current workflows is unverified). Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-229 | Error | The account profile could not be found. | Project/assessment error mapping: PROFILE_NOT_FOUND. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-230 | Error | The assignment could not be found. Please refresh the application. | Project/assessment error mapping: ASSIGNMENT_NOT_FOUND. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-231 | Error | The assignment has been completed, canceled, or replaced. Please check the latest application. | Project/assessment error mapping: ASSIGNMENT_LOCKED. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-232 | Error | The application is no longer awaiting assessment. Please view the result or application. | Project/assessment error mapping: VERIFICATION_LOCKED. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-233 | Error | The appointment has not been confirmed. Please check the application and payment. | Project/assessment error mapping: BOOKING_NOT_CONFIRMED. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-234 | Error | The assessment schedule is invalid. Please contact support. | Project/assessment error mapping: INVALID_VERIFICATION_SCHEDULE. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-235 | Error | The meeting room has not been prepared. Please try again. | Project/assessment error mapping: MEETING_ROOM_REQUIRED. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-236 | Error | The assessment session status has changed. Please refresh. | Project/assessment error mapping: INVALID_MEETING_STATE. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-237 | Error | Unable to update the session timestamp. Please try again or contact support. | Project/assessment error mapping: CLOCK_CONFLICT. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-238 | Error | The meeting room has just changed. Please refresh before trying again. | Project/assessment error mapping: MEETING_CONFLICT. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-239 | Error | The meeting room service is not ready. Please try again later. | Project/assessment error mapping: JITSI_NOT_CONFIGURED. Displayed only when feedback is enabled (src/services/project-errors.ts). |
| MSG-240 | Error | You do not have permission to join this assessment session. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:79). Displayed only if feedback is enabled. |
| MSG-241 | Error | Unable to access the meeting room. Please try again. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:93). Displayed only if feedback is enabled. |
| MSG-242 | Error | This assignment could not be found, or you are no longer assigned to assess the project. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:98). Displayed only if feedback is enabled. |
| MSG-243 | Error | Your session has expired or is invalid. Please sign in again. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:100). Displayed only if feedback is enabled. |
| MSG-244 | Error | You do not have permission to perform this action. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:101, 134). Displayed only if feedback is enabled. |
| MSG-245 | Error | The project list API could not be found on the server. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:103). Displayed only if feedback is enabled. |
| MSG-246 | Error | Unable to load the data. Please try again. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:106). Displayed only if feedback is enabled. |
| MSG-247 | Error | Unable to update the project. Please try again. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:107). Displayed only if feedback is enabled. |
| MSG-248 | Error | Your session is invalid or has expired. Please sign in again. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:110). Displayed only if feedback is enabled. |
| MSG-249 | Error | You can lead a maximum of {limit} ongoing projects simultaneously. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:115). Displayed only if feedback is enabled. |
| MSG-250 | Error | The total number of positions must equal {quantity} (the expected number of members minus the project creator). | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:119). Displayed only if feedback is enabled. |
| MSG-251 | Error | Invalid invitation status. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:121). Displayed only if feedback is enabled. |
| MSG-252 | Error | Invalid join request status. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:121). Displayed only if feedback is enabled. |
| MSG-253 | Error | Only projects awaiting approval or previously rejected can be submitted for review. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:123). Displayed only if feedback is enabled. |
| MSG-254 | Error | Only projects awaiting approval, previously rejected, or active and still recruiting can be updated. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:124). Displayed only if feedback is enabled. |
| MSG-255 | Error | Members can only leave or be removed while the project is active. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:125). Displayed only if feedback is enabled. |
| MSG-256 | Error | The project must be public and active to perform this action. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:126). Displayed only if feedback is enabled. |
| MSG-257 | Error | The project must be active to perform this action. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:126). Displayed only if feedback is enabled. |
| MSG-258 | Error | Only active student accounts can perform this action. Please check your account and the account of the invitee or requester. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:129). Displayed only if feedback is enabled. |
| MSG-259 | Error | Only the project creator can view member recommendations. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:130). Displayed only if feedback is enabled. |
| MSG-260 | Error | Only the project creator can remove members. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:131). Displayed only if feedback is enabled. |
| MSG-261 | Error | Only the invitee can accept or decline this invitation. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:132). Displayed only if feedback is enabled. |
| MSG-262 | Error | Only the project creator can send, view, or cancel invitations. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:132). Displayed only if feedback is enabled. |
| MSG-263 | Error | You can only cancel your own join request. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:133). Displayed only if feedback is enabled. |
| MSG-264 | Error | Only the project creator can view and process join requests. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:133). Displayed only if feedback is enabled. |
| MSG-265 | Error | Only the project creator can update the project. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:137). Displayed only if feedback is enabled. |
| MSG-266 | Error | Only the project creator can delete the project. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:138). Displayed only if feedback is enabled. |
| MSG-267 | Error | Only the team leader or project creator can perform this action. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:139). Displayed only if feedback is enabled. |
| MSG-268 | Error | The moderator's profile could not be found. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:141). Displayed only if feedback is enabled. |
| MSG-269 | Error | The invitee is already a member of the project. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:142). Displayed only if feedback is enabled. |
| MSG-270 | Error | You are already a member of the project. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:142). Displayed only if feedback is enabled. |
| MSG-271 | Error | Unable to perform the action on the project. Please try again. | Specific localizeProjectError branch for permissions, state, limits, meeting errors, or route/method/status fallback (src/services/project-errors.ts:145). Displayed only if feedback is enabled. |
| MSG-272 | Error | {API message} | Prefers readable Vietnamese text from body.message, body.error.message, or body.detail; localizeProjectError may override it (api-feedback.ts). |
| MSG-273 | Error | {label} cannot be empty. | Required/empty field validation from body.errors, with labels mapped by fieldNames (api-feedback.ts). |
| MSG-274 | Error | {label} is invalid. Please check it again. | Other field validation errors; default label is "Entered information" (api-feedback.ts). |
| MSG-275 | Error | {Up to 3 validation messages separated by spaces} | The API returns multiple field errors; duplicates are removed and at most 3 messages are included (api-feedback.ts). |
| MSG-276 | Error | Incorrect email address or password. | HTTP 401 on /auth/login when no specific message or code is provided (api-feedback.ts). |
| MSG-277 | Error | You do not have permission to perform this action on {subject}. | HTTP 403 when no specific message or code is provided (api-feedback.ts). |
| MSG-278 | Error | {subject} could not be found. The content may have been deleted or may no longer be accessible. | HTTP 404 when no specific message or code is provided (api-feedback.ts). |
| MSG-279 | Error | {Capitalized subject} has changed or is duplicated. Please reload and try again. | HTTP 409 when no specific message or code is provided (api-feedback.ts). |
| MSG-280 | Error | The file exceeds the allowed size. For profile images, please select an image no larger than 5 MB. | HTTP 413: payload too large (api-feedback.ts). |
| MSG-281 | Error | The file format is not supported. For images, please select JPG, PNG, or WebP. | HTTP 415: unsupported media type (api-feedback.ts). |
| MSG-282 | Error | You have performed too many actions in succession. Please wait a moment and try again. | HTTP 429: too many requests (api-feedback.ts). |
| MSG-283 | Error | The information for {subject} is invalid. Please check the fields and try again. | HTTP 400 or 422: invalid request or validation failure (api-feedback.ts). |
| MSG-284 | Error | Unable to process {subject} because the service is experiencing an issue. Please try again later. | HTTP 500 or higher, or a non-ApiError normalized to 502 (api-feedback.ts). |
| MSG-285 | Error | Unable to process {subject}. Please check your connection and try again. | Final fallback for another or missing HTTP status (api-feedback.ts). |
| MSG-286 | Error | The partner profile could not be found. | A partner profile is updated successfully, but the reload response does not contain a profile. The error is passed to ActionFeedback (src/services/company.service.ts). |


## Dynamic message templates

- `{subject}` is selected according to the first matching route, in this order: partner profile; profile; image or attachment; job application; task report; task; advertisement; payment request; job posting; comment; community post; verification application; project; notification; account; your request.
- `{label}` mappings: ContactEmail → Contact email; Email → Email; Phone → Phone number; OrganizationName → Organization name; FullName → Full name; Password → Password; ConfirmPassword → Confirm password; Description → Content; Title → Title; Address → Address; File → Image file; otherwise → Entered information.
- For the dynamic mutation success template, `{action}` is deleted for DELETE, submitted for POST, and updated for other methods.
- By default, GET/HEAD/OPTIONS and intermediate images/files/ai-images endpoints do not emit success feedback. auth/me, auth/refresh, notifications/unread-count, and /release emit neither success nor error feedback. feedback:false disables both types; feedback.success:false or feedback.error:false disables the respective type. A caller may still emit its own toast.
- reportApiFailure emits toasts only for errors that are not instances of ApiError, using a readable message or fallback. ActionFeedback filters messages and provides a fallback. Local ActionFeedback messages may be combined, replaced, or discarded by the filter (a maximum of 800 characters, and the current implementation requires Vietnamese characters).
- Main sources: src/store/toast.store.ts; src/components/ui/ActionFeedback.tsx; src/services/api.ts; src/utils/api-feedback.ts; src/services/project-errors.ts.
- The toast store supports only Success and Error. Each toast is displayed for 3,000 ms; a new toast replaces the previous one. Warning and Info are not members of ToastType.

