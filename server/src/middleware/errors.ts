import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
export function notFound(_req:Request,res:Response){res.status(404).json({success:false,message:'API route not found'});}
export function errorHandler(error:unknown,_req:Request,res:Response,_next:NextFunction){
 if(error instanceof ZodError)return res.status(400).json({success:false,message:'Validation failed',errors:error.issues.map(i=>({path:i.path.join('.'),message:i.message}))});
 const err=error as any;
 if(err?.code===11000)return res.status(409).json({success:false,message:'A record with this unique identifier already exists'});
 if(err?.name==='ValidationError')return res.status(400).json({success:false,message:'Database validation failed'});
 if(err?.type==='entity.too.large')return res.status(413).json({success:false,message:'Request body is too large'});
 console.error('API error:',error);res.status(500).json({success:false,message:'Internal server error'});
}
