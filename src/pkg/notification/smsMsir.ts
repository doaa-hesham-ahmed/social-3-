import axios from "axios";
import { INotifictionProvider } from "./notification.interface";

interface ISmsMisrConfig {
    apiUrl: string;
    username: string;
    password: string;
    sender: string;
    environment: string;
    language: string;
}

export class SmsMisrProvider implements INotifictionProvider {
    private readonly config: ISmsMisrConfig;

    constructor(config: ISmsMisrConfig) {
        this.config = config;
    }

    //to -> mobile number
    //title -> Welcome
    //body -> welcome to app
    async send(to: string, title: string, body: string): Promise<void> {
        const params = new URLSearchParams({
            environment: this.config.environment,
            username: this.config.username,
            password: this.config.password,
            sender: this.config.sender,
            mobile: to,
            language: this.config.language,
            // SMS has no subject field, so title and body go in one message
            message: `${title}\n${body}`,
        });

        await axios.post(this.config.apiUrl, params, {
            headers: {
                "Content-Type": "application/x-www-form-urlencoded",
                "Accept": "application/json",
            },
        });
    }
}