import { INotifictionProvider } from "./notification.interface";
import { App, initializeApp, cert } from "firebase-admin/app";
import {getMessaging , Message } from "firebase-admin/messaging";

export class FirebaseProvider implements INotifictionProvider {
    private readonly client : App ;
    constructor(config:any){
         this.client = initializeApp({
       credential: cert(config)
       });
    }
    //to -> FCM token
    //title -> Welcom
    //body -> welcom to app
   async send(to: string, title: string, body: string): Promise<void>{
       const message: Message = {
            token: to,
            notification :{
                title,
                body
            }
       };
       await getMessaging (this.client).send(message)
   }
}