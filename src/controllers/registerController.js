import mongoose from 'mongoose';
import { RegisterSchema } from '../models/modelRegister';
const Register = mongoose.model('Register', RegisterSchema);
export const addNewRegister = async (req, res) => {
    try {
        let newRegister = new Register(req.body);
        let register = await newRegister.save();
        res.json(register);
    } catch (err) {
        res.send(err);
    }
};
export const getRegisters = async (req, res) => {
    try {
        let registers = await Register.find({});
        res.json(registers);
    } catch (err) {
        res.send(err);
    }
};
export const getRegisterWithID = async (req, res) => {
    try {
        let register = await Register.findById(req.params.registerId);
        res.json(register);
    } catch (err) {
        res.send(err);
    }
};
export const updateRegister = async (req, res) => {
    try {
        letregister = await Register.findOneAndUpdate({ _id: req.params.registerId }, req.body, { new: true });
        res.json(register);
    } catch (err) {
        res.send(err);
    }
};
export const deleteRegister = async (req, res) => {
    try {
        await Register.remove({ _id: req.params.registerId });
        res.json({ message: 'Successfully deleted user' });
    } catch (err) {
        res.send(err);
    }
};