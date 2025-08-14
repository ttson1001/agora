import "dotenv/config";
import express from "express";
import cors from "cors";
import AgoraAccessToken from "agora-access-token";
const { RtcTokenBuilder, RtcRole } = AgoraAccessToken;

const app = express();
app.use(cors());
app.use(express.json());

const APP_ID = process.env.AGORA_APP_ID;
const APP_CERTIFICATE = process.env.AGORA_APP_CERTIFICATE;
const PORT = process.env.PORT || 3000;

if (!APP_ID || !APP_CERTIFICATE) {
    console.warn("[WARN] Missing AGORA_APP_ID or AGORA_APP_CERTIFICATE environment variables.");
}

app.get("/healthz", (req, res) => {
    return res.status(200).json({ ok: true });
});

app.get("/agora-token", (req, res) => {
    const channelName = req.query.channelName;
    if (!channelName) {
        return res.status(400).json({ error: "channelName is required" });
    }

    if (!APP_ID || !APP_CERTIFICATE) {
        return res.status(500).json({ error: "Server misconfigured: missing AGORA credentials" });
    }

    const uidParam = req.query.uid;
    const userAccount = req.query.userAccount ? String(req.query.userAccount) : undefined;
    const uid = uidParam !== undefined ? Number(uidParam) : 0;
    if (!userAccount && (Number.isNaN(uid) || uid < 0)) {
        return res.status(400).json({ error: "uid must be a non-negative number or provide userAccount as a string" });
    }

    const roleParam = String(req.query.role || "publisher").toLowerCase();
    const role = roleParam === "subscriber" || roleParam === "2" ? RtcRole.SUBSCRIBER : RtcRole.PUBLISHER;

    const expireParam = req.query.expireTime || req.query.expire || req.query.ttl;
    let expireTime = expireParam !== undefined ? Number(expireParam) : 3600;
    if (Number.isNaN(expireTime) || expireTime <= 0) {
        return res.status(400).json({ error: "expireTime must be a positive number (seconds)" });
    }
    // Max 24h per Agora docs
    if (expireTime > 86400) expireTime = 86400;

    const currentTimestamp = Math.floor(Date.now() / 1000);
    const privilegeExpireTime = currentTimestamp + expireTime;

    try {
        let token;
        if (userAccount && userAccount.length > 0) {
            token = RtcTokenBuilder.buildTokenWithAccount(
                APP_ID,
                APP_CERTIFICATE,
                channelName,
                userAccount,
                role,
                privilegeExpireTime
            );
        } else {
            token = RtcTokenBuilder.buildTokenWithUid(
                APP_ID,
                APP_CERTIFICATE,
                channelName,
                uid,
                role,
                privilegeExpireTime
            );
        }

        return res.json({ channelName, token, uid: userAccount ? undefined : uid, userAccount: userAccount || undefined, role: role === RtcRole.PUBLISHER ? "publisher" : "subscriber", expireTime });
    } catch (error) {
        console.error("[ERROR] Failed to build token:", error);
        return res.status(500).json({ error: "Failed to generate token" });
    }
});

app.listen(PORT, () => {
    console.log(`Token server running on port ${PORT}`);
});