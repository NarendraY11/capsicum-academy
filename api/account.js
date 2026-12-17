'use strict';
// Preserve the unchanged historical fixture handler; never expose it in Vercel.
const historical=require('../archive/legacy-online-api/account.js');
module.exports=(req,res)=>process.env.VERCEL==='1'||process.env.CAP_ONLINE_ENABLED==='true'?res.status(410).json({error:'Legacy account API retired'}):historical(req,res);
