import express from 'express'
import {router} from "./route";
import {globalErrorHandler} from "./lib/error/error.handler";
import cors from "cors";

export function createApp() {
    const app = express();
    app.use(express.json());
    app.use(cors({origin:"*"}))
    app.use('/api', router);
    app.post('/',(req,res,next)=>{
        console.log(req.body);
        res.send('ok');
    })
    app.use(globalErrorHandler);
    return app;
}