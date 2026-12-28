import { createClient } from "npm:@supabase/supabase-js@2";
import { Document, HeadingLevel, Packer, Paragraph } from "npm:docx@9.5.1";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: cors });
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function digest(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

function cleanText(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !serviceKey || !anonKey) return reply(500, { error: "server_configuration_missing" });

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const authHeader = req.headers.get("Authorization") || "";
  const bearer = authHeader.match(/^Bearer\s+(.+)$/i)?.[1] || "";
  const ownerClient = bearer
    ? createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${bearer}` } } })
    : null;

  try {
    const body = await req.json();
    const action = cleanText(body?.action, 24);

    if (action === "resolve") {
      const token = cleanText(body?.token, 128);
      if (!/^[a-f0-9]{64}$/.test(token)) return reply(404, { error: "link_not_found" });
      const tokenHash = await digest(token);
      const { data, error } = await admin.from("link_lab_campaigns")
        .select("id,title,page_title,page_message,brand_name,accent_color,consent_notice,template_html,collect_name,collect_email,collect_organization,collect_message,collect_browser,allow_location,status,expires_at,max_visits,visit_count")
        .eq("token_hash", tokenHash).maybeSingle();
      if (error || !data || data.status !== "active" || (data.expires_at && new Date(data.expires_at).getTime() <= Date.now()) || (data.max_visits && data.visit_count >= data.max_visits)) {
        return reply(404, { error: "link_unavailable" });
      }
      return reply(200, { campaign: data });
    }

    if (action === "submit") {
      const token = cleanText(body?.token, 128);
      if (!/^[a-f0-9]{64}$/.test(token)) return reply(404, { error: "link_unavailable" });
      const tokenHash = await digest(token);
      const { data: campaign, error: lookupError } = await admin.from("link_lab_campaigns")
        .select("id,collect_name,collect_email,collect_organization,collect_message,collect_browser,allow_location,status,expires_at,max_visits,visit_count")
        .eq("token_hash", tokenHash).maybeSingle();
      if (lookupError || !campaign || campaign.status !== "active" || (campaign.expires_at && new Date(campaign.expires_at).getTime() <= Date.now()) || (campaign.max_visits && campaign.visit_count >= campaign.max_visits)) {
        return reply(404, { error: "link_unavailable" });
      }
      const consent = body?.consent;
      if (!consent || consent.accepted !== true) return reply(400, { error: "explicit_consent_required" });
      const browser = campaign.collect_browser && consent.browser === true && body?.browser_info && typeof body.browser_info === "object"
        ? {
            language: cleanText(body.browser_info.language, 40),
            timezone: cleanText(body.browser_info.timezone, 80),
            screen: cleanText(body.browser_info.screen, 40),
            platform: cleanText(body.browser_info.platform, 80),
            userAgent: cleanText(body.browser_info.userAgent, 300),
          } : {};
      const location = campaign.allow_location && consent.location === true && body?.location && typeof body.location === "object"
        ? {
            latitude: Number(body.location.latitude),
            longitude: Number(body.location.longitude),
            accuracy: Number(body.location.accuracy),
            capturedAt: new Date().toISOString(),
          } : null;
      if (location && (!Number.isFinite(location.latitude) || Math.abs(location.latitude) > 90 || !Number.isFinite(location.longitude) || Math.abs(location.longitude) > 180 || !Number.isFinite(location.accuracy) || location.accuracy < 0)) {
        return reply(400, { error: "invalid_location" });
      }
      const payload = {
        visitor_name: campaign.collect_name ? cleanText(body.visitor_name, 120) : null,
        visitor_email: campaign.collect_email ? cleanText(body.visitor_email, 254) : null,
        organization: campaign.collect_organization ? cleanText(body.organization, 120) : null,
        message: campaign.collect_message ? cleanText(body.message, 2000) : null,
        browser_info: browser,
        location,
        consent: { accepted: true, browser: Boolean(browser && Object.keys(browser).length), location: Boolean(location), acceptedAt: new Date().toISOString(), noticeVersion: "1" },
      };
      if (payload.visitor_email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(payload.visitor_email)) return reply(400, { error: "invalid_email" });
      const { data: submissionId, error: submitError } = await admin.rpc("link_lab_submit_consent", {
        p_campaign_id: campaign.id,
        p_submission: payload,
      });
      if (submitError) return reply(409, { error: "campaign_unavailable_or_submission_rejected" });
      return reply(200, { submitted: true, receipt: submissionId });
    }

    if (action === "live_request") {
      if (body?.live_consent !== true) return reply(400, { error: "explicit_live_consent_required" });
      const token = cleanText(body?.token, 128);
      if (!/^[a-f0-9]{64}$/.test(token)) return reply(404, { error: "link_unavailable" });
      const tokenHash = await digest(token);
      const { data: campaign, error } = await admin.from("link_lab_campaigns")
        .select("id,owner_id,status,expires_at").eq("token_hash", tokenHash).maybeSingle();
      if (error || !campaign || campaign.status !== "active" || (campaign.expires_at && new Date(campaign.expires_at).getTime() <= Date.now())) {
        return reply(404, { error: "link_unavailable" });
      }
      const roomKey = randomToken();
      const { data: session, error: createError } = await admin.from("link_lab_live_sessions")
        .insert({ campaign_id: campaign.id, owner_id: campaign.owner_id, room_key: roomKey,
          expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString() })
        .select("id,created_at,expires_at").single();
      if (createError || !session) return reply(503, { error: "live_session_unavailable" });
      return reply(200, { session_id: session.id, room_key: roomKey, expires_at: session.expires_at });
    }

    if (action === "live_end" && body?.role === "visitor") {
      const sessionId = cleanText(body?.session_id, 64);
      const roomKey = cleanText(body?.room_key, 128);
      if (!/^[0-9a-f-]{36}$/i.test(sessionId) || !/^[a-f0-9]{64}$/.test(roomKey)) return reply(404, { error: "session_not_found" });
      const { data, error } = await admin.from("link_lab_live_sessions").update({ status: "ended", updated_at: new Date().toISOString() })
        .eq("id", sessionId).eq("room_key", roomKey).in("status", ["waiting","active"]).select("id").maybeSingle();
      if (error || !data) return reply(404, { error: "session_not_found" });
      return reply(200, { ended: true });
    }

    if (!ownerClient || !bearer) return reply(401, { error: "authentication_required" });
    const { data: userData, error: authError } = await ownerClient.auth.getUser(bearer);
    const ownerId = userData?.user?.id;
    if (authError || !ownerId) return reply(401, { error: "invalid_session" });

    if (action === "live_list") {
      const { data, error } = await admin.from("link_lab_live_sessions")
        .select("id,campaign_id,status,created_at,expires_at,room_key")
        .eq("owner_id", ownerId).in("status", ["waiting","active"])
        .gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(30);
      if (error) return reply(500, { error: "live_session_list_failed" });
      return reply(200, { sessions: data || [] });
    }

    if (action === "live_join") {
      const id = cleanText(body?.session_id, 64);
      if (!/^[0-9a-f-]{36}$/i.test(id)) return reply(400, { error: "invalid_session_id" });
      const { data, error } = await admin.from("link_lab_live_sessions")
        .update({ status: "active", updated_at: new Date().toISOString() })
        .eq("id", id).eq("owner_id", ownerId).in("status", ["waiting","active"])
        .gt("expires_at", new Date().toISOString())
        .select("id,campaign_id,room_key,expires_at").maybeSingle();
      if (error || !data) return reply(404, { error: "live_session_not_available" });
      return reply(200, { session: data });
    }

    if (action === "live_end") {
      const id = cleanText(body?.session_id, 64);
      if (!/^[0-9a-f-]{36}$/i.test(id)) return reply(400, { error: "invalid_session_id" });
      const { data, error } = await admin.from("link_lab_live_sessions")
        .update({ status: "ended", updated_at: new Date().toISOString() })
        .eq("id", id).eq("owner_id", ownerId).in("status", ["waiting","active"])
        .select("id").maybeSingle();
      if (error || !data) return reply(404, { error: "session_not_found" });
      return reply(200, { ended: true });
    }

    if (action === "create") {
      const token = randomToken();
      const title = cleanText(body.title, 120);
      const pageTitle = cleanText(body.page_title, 120);
      const pageMessage = cleanText(body.page_message, 1000);
      const consentNotice = cleanText(body.consent_notice, 1500);
      const accentColor = cleanText(body.accent_color, 7) || "#14b8a6";
      if (!title || !pageTitle || pageMessage.length < 1 || consentNotice.length < 20 || !/^#[0-9a-fA-F]{6}$/.test(accentColor)) return reply(400, { error: "invalid_campaign_details" });
      const expiryDays = Math.min(365, Math.max(1, Number(body.expiry_days) || 30));
      const maxVisits = body.max_visits === null || body.max_visits === "" ? null : Math.min(10000, Math.max(1, Number(body.max_visits) || 1));
      const { data, error } = await admin.from("link_lab_campaigns").insert({
        owner_id: ownerId,
        title,
        page_title: pageTitle,
        page_message: pageMessage,
        template_html: cleanText(body.template_html, 25000),
        brand_name: cleanText(body.brand_name, 80) || "BLACKGLASS",
        accent_color: accentColor,
        consent_notice: consentNotice,
        collect_name: body.collect_name !== false,
        collect_email: body.collect_email === true,
        collect_organization: body.collect_organization === true,
        collect_message: body.collect_message === true,
        collect_browser: body.collect_browser !== false,
        allow_location: body.allow_location === true,
        token_hash: await digest(token),
        expires_at: new Date(Date.now() + expiryDays * 86400000).toISOString(),
        max_visits: maxVisits,
      }).select("id,title,status,expires_at,max_visits,visit_count,created_at").single();
      if (error || !data) return reply(500, { error: "campaign_create_failed" });
      return reply(200, { campaign: data, token });
    }

    if (action === "list") {
      const { data: campaigns, error } = await admin.from("link_lab_campaigns").select("id,title,page_title,page_message,brand_name,accent_color,consent_notice,collect_name,collect_email,collect_organization,collect_message,collect_browser,allow_location,status,expires_at,max_visits,visit_count,created_at").eq("owner_id", ownerId).order("created_at", { ascending: false });
      if (error) return reply(500, { error: "campaign_list_failed" });
      const ids = (campaigns || []).map((c) => c.id);
      const { data: submissions, error: submissionsError } = ids.length
        ? await admin.from("link_lab_submissions").select("*").in("campaign_id", ids).order("submitted_at", { ascending: false }).limit(500)
        : { data: [], error: null };
      if (submissionsError) return reply(500, { error: "submission_list_failed" });
      return reply(200, { campaigns: campaigns || [], submissions: submissions || [] });
    }

    if (action === "report") {
      const id = cleanText(body.id, 64);
      if (!/^[0-9a-f-]{36}$/i.test(id)) return reply(400, { error: "invalid_campaign_id" });
      const { data: campaign, error: campaignError } = await admin.from("link_lab_campaigns")
        .select("id,title,page_title,brand_name,created_at,expires_at,status,owner_id")
        .eq("id", id).eq("owner_id", ownerId).maybeSingle();
      if (campaignError || !campaign) return reply(404, { error: "campaign_not_found" });
      const { data: rows, error: rowsError } = await admin.from("link_lab_submissions")
        .select("visitor_name,visitor_email,organization,message,browser_info,location,consent,submitted_at")
        .eq("campaign_id", id).order("submitted_at", { ascending: true }).limit(500);
      if (rowsError) return reply(500, { error: "report_data_failed" });
      const children = [
        new Paragraph({ text: "BLACKGLASS LINK LAB", heading: HeadingLevel.TITLE }),
        new Paragraph({ text: "Consent-based campaign report", heading: HeadingLevel.HEADING_1 }),
        new Paragraph({ text: `Campaign: ${campaign.title}` }),
        new Paragraph({ text: `Page: ${campaign.page_title}` }),
        new Paragraph({ text: `Status: ${campaign.status}` }),
        new Paragraph({ text: `Created: ${new Date(campaign.created_at).toLocaleString("en-GB")}` }),
        new Paragraph({ text: `Generated: ${new Date().toLocaleString("en-GB")}` }),
        new Paragraph({ text: `Consented submissions: ${(rows || []).length}` }),
        new Paragraph({ text: "Privacy note: This report contains only information explicitly submitted after visitor consent. Denied visits are not recorded. No passwords, OTPs, recovery codes, session tokens or payment data are collected.", }),
        new Paragraph({ text: "Visitor submissions", heading: HeadingLevel.HEADING_1 }),
      ];
      for (let i = 0; i < (rows || []).length; i++) {
        const row = rows![i];
        children.push(
          new Paragraph({ text: `Submission ${i + 1}`, heading: HeadingLevel.HEADING_2 }),
          new Paragraph({ text: `Name: ${row.visitor_name || "Not provided"}` }),
          new Paragraph({ text: `Email: ${row.visitor_email || "Not provided"}` }),
          new Paragraph({ text: `Organization: ${row.organization || "Not provided"}` }),
          new Paragraph({ text: `Message: ${row.message || "Not provided"}` }),
          new Paragraph({ text: `Browser/device: ${JSON.stringify(row.browser_info || {})}` }),
          new Paragraph({ text: `Location: ${row.location ? `${row.location.latitude}, ${row.location.longitude} (±${row.location.accuracy}m)` : "Not shared"}` }),
          new Paragraph({ text: `Consent accepted: ${row.consent?.acceptedAt || row.submitted_at}` }),
          new Paragraph({ text: `Submitted: ${new Date(row.submitted_at).toLocaleString("en-GB")}` }),
        );
      }
      if (!(rows || []).length) children.push(new Paragraph({ text: "No consented visitor submissions have been received." }));
      const doc = new Document({ sections: [{ children }] });
      const base64 = await Packer.toBase64(doc);
      return reply(200, { filename: `blackglass-link-lab-${campaign.id}.docx`, base64 });
    }

    if (action === "rotate") {
      const id = cleanText(body.id, 64);
      if (!/^[0-9a-f-]{36}$/i.test(id)) return reply(400, { error: "invalid_campaign_id" });
      const token = randomToken();
      const { data, error } = await admin.from("link_lab_campaigns")
        .update({ token_hash: await digest(token), updated_at: new Date().toISOString() })
        .eq("id", id).eq("owner_id", ownerId).neq("status", "revoked")
        .select("id,title,status,expires_at,max_visits,visit_count").maybeSingle();
      if (error || !data) return reply(404, { error: "campaign_not_found_or_revoked" });
      return reply(200, { campaign: data, token });
    }

    if (action === "status") {
      const id = cleanText(body.id, 64);
      const status = body.status;
      if (!/^[0-9a-f-]{36}$/i.test(id) || !["active", "paused", "revoked"].includes(status)) return reply(400, { error: "invalid_status_request" });
      const { data, error } = await admin.from("link_lab_campaigns").update({ status, updated_at: new Date().toISOString() })
        .eq("id", id).eq("owner_id", ownerId).select("id,status").maybeSingle();
      if (error || !data) return reply(404, { error: "campaign_not_found" });
      return reply(200, { campaign: data });
    }

    return reply(400, { error: "unknown_action" });
  } catch {
    return reply(400, { error: "invalid_request" });
  }
});
