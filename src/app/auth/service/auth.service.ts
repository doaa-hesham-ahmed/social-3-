import {
    RegisterDto, LoginDto, SendOtpDto, VerifyAccountDto, TwoStepVerifyDto, VerifyCodeActive2StepVerify, ResetPasswordDto
} from "../dto";
import userRepository ,{UserRepository} from "./../../user/repository/user.repository";
import {userAlreadyExist, userAlreadyVerified, userNotExist} from "../../user/error";
import {generatedOtp} from "../../../lib/utils/otp";
import {comparePassword, hashedPassword} from "../utils/hash";
import {toMs, toSeconds} from "../../../pkg/utils/time";
import {mailjetProvider, nodemailerProvider} from "../../../lib/notification/init";
import {INotifictionProvider} from "../../../pkg/notification/notification.interface";
import {invalidCode, invalidPassword, otpExpired, verificationEnabled, verifyAccountFirst} from "../error";
import {generateaccessToken, generaterefreshToken} from "../utils/token";
import {verifyGoogleToken} from "../../../lib/utils/google.auth";
import {AppError} from "../../../lib/error/error";
import {Provider} from "../enum";
import jwt from "jsonwebtoken";
import {env} from "../../../lib/config/env";
import {TUserPayload} from "../../../lib/interface/userPayload.interface";
import {TOKENS} from "../../../lib/di/token";
import {ICachProvider} from "../../../pkg/cache/cach.interface";
import {inject, injectable} from "tsyringe";

@injectable()
export class AuthService{
    private twoStepVerificationKey:any= '2-step-verification';
    private sendOtpKey = 'otp';
        constructor(@inject(TOKENS.UserRepository) private readonly userRepository:UserRepository ,
                    @inject(TOKENS.NodeMailerProvider) private readonly mailProvider:INotifictionProvider,
                    @inject(TOKENS.CacheProvider) private readonly cacheProvider:ICachProvider
        ) {
            this.mailProvider=mailjetProvider;
            // this.mailProvider=nodemailerProvider;
              }
     register = async(registerDto:RegisterDto)=> {
        // 1-check userByEmail Exist
        const User = await this.userRepository.findByEmail(registerDto.email);
        // 1.1 if-> exist throw an Error
        if (User) throw userAlreadyExist;

        // 2-prepare Date (hash-password)
         registerDto.password = await hashedPassword(registerDto.password);

        // 3-save User into DB
        const createdUser = await this.userRepository.create(registerDto);

        // 4-generate & send email verification
        const otp = generatedOtp();

// console.log(`${userDate.email}: ${otp}`);

        //Fixed: Added await here so the OTP saves before the email sends
        // await otpRepository.createOtp({
        //     code: otp,
        //     email: userDate.email,
        //     expiredAt: new Date(Date.now() + toMs(5, 'minutes'))
        // });
        await this.cacheProvider.set(`${this.sendOtpKey}:${createdUser._id.toString()}`, otp, toSeconds(3,'minutes'));

        // await this.mailProvider.send(registerDto.email, 'verification code',
        //     `<h2>Email Verification</h2>
        //    <p>Your OTP code is: <strong>${otp}</strong></p>
        //    <p>This code expires in 3 minutes.</p>
        //    <p>Please do not share this code with anyone.</p>`);
        // //5-save otp into DB
        return createdUser;

       }

     verifyAcount = async (verifyAcountDto: VerifyAccountDto) => {
    const user = await this.userRepository.findByEmail(verifyAcountDto.email);

    if (!user) throw userNotExist;

    if (user.isVerified === true) throw userAlreadyVerified;

    const otpKey = `otp:${user._id.toString()}`;

    const otp = await this.cacheProvider.get(otpKey);

    console.log("VERIFY KEY:", otpKey);
    console.log("VERIFY OTP:", otp);
    console.log("VERIFY TTL:", await this.cacheProvider.ttl(otpKey));

    if (!otp) throw otpExpired;

    if (otp !== verifyAcountDto.code) throw invalidCode;

    const updatedUser = await this.userRepository.update(
        { email: verifyAcountDto.email },
        { isVerified: true }
    );

    await this.cacheProvider.del(otpKey);

    return updatedUser;
       };

     login =async(loginDto:LoginDto)=> {
        const User = await this.userRepository.findByEmail(loginDto.email);

        if (!User) throw userNotExist;

        if (User.isVerified !== true) throw verifyAccountFirst;

        const matching = await comparePassword(loginDto.password, User.password);

        if (!matching) throw invalidPassword;

        //save fcm
        if (loginDto.fcmToken) {
            await this.userRepository.update({_id:User._id},{$addToSet:{fcmToken:loginDto.fcmToken}});
        }

        const accessToken = generateaccessToken({id:User._id,name:User.userName});
        const refreshToken = generaterefreshToken({id:User._id,name:User.userName});
        if (User.twoStepVerification === true) throw verificationEnabled;

        const ttlRemaining = await  this.cacheProvider.ttl(`${loginDto.email}:login`);
        const attempts = ttlRemaining ?? 5;
        const ttl = ttlRemaining === -2 ? toSeconds(3,"minutes"):ttlRemaining;
        await this.cacheProvider.set(`${loginDto.email}:login`,String(+attempts - 1),ttl);
        return{accessToken,refreshToken};

        // const otp = generatedOtp();
        // await this.cacheProvider.set(`${this.sendOtpKey}${User._id.toString()}`, otp, toSeconds(1,'minutes'));
        //  await this.mailProvider.send(loginDto.email, 'verification code',
        //   `<h2>Email Verification</h2>
        //    <p>Your OTP code is: <strong>${otp}</strong></p>
        //    <p>This code expires in 3 minutes.</p>
        //    <p>Please do not share this code with anyone.</p>`)
        // return User;
    }

     sendOtp = async (sendOtpDto: SendOtpDto) => {
    const User = await this.userRepository.findByEmail(sendOtpDto.email);

    if (!User) throw userNotExist;

    const otpKey = `otp:${User._id.toString()}`;

    await this.cacheProvider.del(otpKey);

    const otp = generatedOtp();

    console.log(`${User.email}: ${otp}`);

    await this.cacheProvider.set(otpKey, otp, 180);

    console.log("SEND OTP KEY:", otpKey);
    console.log("SEND OTP VALUE:", await this.cacheProvider.get(otpKey));
    console.log("SEND OTP TTL:", await this.cacheProvider.ttl(otpKey));

    await mailjetProvider.send(
        sendOtpDto.email,
        'New verification code',
        `<h2>Email Verification</h2>
         <p>Your OTP code is: <strong>${otp}</strong></p>
         <p>This code expires in 3 minutes.</p>
         <p>Please do not share this code with anyone.</p>`
    );
        };

     resetPassword=async(resetPasswordDto:ResetPasswordDto)=> {
        // 1. Find user by email
        const User = await this.userRepository.findByEmail(resetPasswordDto.email);

        if (!User) throw userNotExist;

        // 1 - Await the OTP from otpRepository
        // const otp = await otpRepository.getOtpByEmail(email);
        const otp = await this.cacheProvider.get(`otp:${User._id.toString()}`);
        if (!otp) throw otpExpired;

        // 2 - Compare codes safely
        if (String(otp) !== String(resetPasswordDto.code)) throw invalidCode;

        // 3 - Hash new password and update user using userRepository
        const hashedpassword = await hashedPassword(resetPasswordDto.newPassowrd);
        await userRepository.update({email:resetPasswordDto.email},{ password: hashedpassword });

        // 4 - Delete OTP using otpRepository
        // await otpRepository.deleteOtpByEmail(email);
        await this.cacheProvider.del(`otp:${User._id.toString()}`);
    }

     loginWithGoogle=async(idToken:string)=> {
        // 1. Verify Google's ID token
        const payload = await verifyGoogleToken(idToken);
        if(!payload) throw new AppError("no payload Provider",400)
        // 2. Find user by email
        let user = await this.userRepository.findByEmail(payload.email as string);

       // if user exist
        if (user) {
              return generateaccessToken({
                  id:user._id,
                  email:user.email,
              })
        }
        // 3. Create user if they don't exist
        const createUser = await this.userRepository.create({

            userName:payload.name,
            email:payload.email,
            provider:Provider.GOOGLE,
            isVerified:true,
        });

        // 4. Generate access and refresh tokens
        return generateaccessToken({
            id:createUser._id,
            email:createUser.email,
        })
    }

     refreshTokenFn = async (token:string)=>{
            const payload = jwt.verify(token,env.jwt.refreshScret) as TUserPayload;
            const accessToken = generateaccessToken({sub:payload.sub,userName:payload.userName})
            const refreshToken = generaterefreshToken({sub:payload.sub,userName:payload.userName});
            return{accessToken,refreshToken}
    }

     enable2StepVerification = async(twoStepVerifyDto : TwoStepVerifyDto) => {

    // 1. Check user existence
    const user = await this.userRepository.findByEmail(twoStepVerifyDto.email);
    if (!user) throw userNotExist;
   // 2. Check if already enabled
   // if (user.twoStepVerification === true) throw verificationEnabled;
   // 3. Generate OTP code
   const code = generatedOtp();
   // 4. Store OTP in cache
    await this.cacheProvider.set(`${this.twoStepVerificationKey}${user._id.toString()}`, code, toSeconds(3, 'minutes')
    );
     // 5. Send OTP to email
  await mailjetProvider.send(twoStepVerifyDto.email, "Two Step Verification",`Your verification code is ${code}`);
}

     verifyCodeActive2StepVerified = async (
        verifyCodeActive2StepVerify: VerifyCodeActive2StepVerify
    ) => {

        // 1. Check user existence
        const user = await this.userRepository.findByEmail(
            verifyCodeActive2StepVerify.email
        );

        if (!user) throw userNotExist;

        // 2. Check if Two-Step Verification is already enabled
        if (user.twoStepVerification === true) {
            throw verificationEnabled;
        }

        // 3. Get OTP from Redis
        const key = `${this.twoStepVerificationKey}${user._id.toString()}`;

        const cacheCode = await this.cacheProvider.get(key);

        // 4. Check OTP expiration / existence
        if (!cacheCode) throw otpExpired;

        // 5. Check OTP validity
        if (String(cacheCode) !== String(verifyCodeActive2StepVerify.code)) {
            throw invalidCode;
        }

        // 6. Delete OTP after successful verification
        await this.cacheProvider.del(key);

        // 7. Activate Two-Step Verification
        const updatedUser = await this.userRepository.update(
            user._id,
            { twoStepVerification: true }
        );

        return updatedUser;
    };


}