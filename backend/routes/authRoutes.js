const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const pool = require("../db");
const { requireAuth } = require("../middleware/authMiddleware");

const router = express.Router();

// Business / CA / User Registration
router.post("/register", async (req, res) => {
    try {
        const {
            name,
            email,
            password,
            organisation_name,
            designation,
            phone,
            gstin,
            address
        } = req.body;

        // Validate required fields
        if (
            !name?.trim() ||
            !email?.trim() ||
            !password ||
            !organisation_name?.trim() ||
            !designation?.trim() ||
            !phone?.trim() ||
            !address?.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Please fill all required fields"
            });
        }

        // Password validation
        if (typeof password !== "string" || password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Check existing email
        const existingUser = await pool.query(
            `SELECT id FROM users
             WHERE LOWER(email) = $1`,
            [normalizedEmail]
        );

        if (existingUser.rows.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 12);

        // Insert new user
        const result = await pool.query(
            `INSERT INTO users
            (
                name,
                email,
                password_hash,
                role,
                is_active,
                must_change_password,
                organisation_name,
                designation,
                phone,
                gstin,
                address
            )
            VALUES
            ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
            RETURNING
                id,
                name,
                email,
                role,
                organisation_name`,
            [
                name.trim(),
                normalizedEmail,
                passwordHash,
                "user",
                true,
                false,
                organisation_name.trim(),
                designation.trim(),
                phone.trim(),
                gstin?.trim() || null,
                address.trim()
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Registration successful",
            user: result.rows[0]
        });

    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        console.error("Registration error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to register account"
        });
    }
});
// Login API
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            !email.trim() ||
            typeof password !== "string" ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        if (!process.env.JWT_SECRET) {
            console.error("JWT_SECRET is not configured");

            return res.status(500).json({
                success: false,
                message: "Server authentication configuration error"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Find registered user
        const result = await pool.query(
            `SELECT id, name, email, password_hash,
                    role, is_active, must_change_password
             FROM users
             WHERE LOWER(email) = $1`,
            [normalizedEmail]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const user = result.rows[0];

        // Check password
        const passwordMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // Check account status
        if (!user.is_active) {
            return res.status(403).json({
                success: false,
                message: "Your account is inactive"
            });
        }

        // Generate JWT
        const token = jwt.sign(
            {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        // Store JWT in HTTP-only cookie
        res.cookie("creditos_token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: process.env.NODE_ENV === "production"
                ? "none"
                : "lax",
            maxAge: 24 * 60 * 60 * 1000,
            path: "/"
        });

        // Update last login time
        await pool.query(
            `UPDATE users
             SET last_login_at = CURRENT_TIMESTAMP
             WHERE id = $1`,
            [user.id]
        );

        return res.status(200).json({
            success: true,
            message: "Login successful",
            must_change_password: user.must_change_password,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error("Login error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to log in"
        });
    }
});
router.get("/me", requireAuth, (req, res) => {
    return res.status(200).json({
        success: true,
        message: "User is authenticated",
        user: req.user
    });
});

//Logout API
router.post("/logout", (req, res) => {
    try {
        res.clearCookie("creditos_token", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: process.env.NODE_ENV === "production"
                ? "none"
                : "lax",
            path: "/"
        });
    return res.status(200).json({
        success: true,
        message: "Logged out successfully"
    });
    } catch (error) {
        console.error("Logout error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to log out"
        });
    }
});
module.exports = router;