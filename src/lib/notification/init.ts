import { env } from "../config/env";
import { MailjetProvider } from "../../pkg/notification/mailjet";
import { NodeMailerProvider } from "../../pkg/notification/nodemailer";
import {FirebaseProvider} from "../../pkg/notification/firebase";
import {SmsMisrProvider} from "../../pkg/notification/smsMsir";

import fs from "node:fs"


//init mailject
export const mailjetProvider = new MailjetProvider({
    apiKey: env.mailjet.apiKey,
    apiSecret: env.mailjet.apiSecret,
    fromEmail: env.mailjet.fromEmail,
    fromName: env.mailjet.fromName,
});

//init nodemailer
export const nodemailerProvider = new NodeMailerProvider({
    user: env.nodemailer.user,
    password: env.nodemailer.mailPassword,
    host: env.nodemailer.host,
    port: env.nodemailer.port,
    fromEmail: env.nodemailer.fromEmail,
});

//init sms msir
export const smsMisrProvider = new SmsMisrProvider({
    apiUrl: env.sms.apiUrl,
    username: env.sms.username,
    password: env.sms.password,
    sender: env.sms.sender,
    environment: env.sms.environment,
    language: env.sms.language,
});

//init firebase
const firebaseConfig = JSON.parse(fs.readFileSync('src/lib/config/social-app-204-firebase-adminsdk-fbsvc-3187af05e2.json',{encoding:'utf-8'}))
export const firebaseProvider = new FirebaseProvider(firebaseConfig);

