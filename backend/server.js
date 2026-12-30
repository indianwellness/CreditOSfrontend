const express = require("express");
const cors = require("cors");
const pool = require("./db");
require("dotenv").config();

const cookieParser = require("cookie-parser");
const authRoutes = require("./routes/authRoutes");

const {
    requireAuth,
    requireAdmin
} = require("./middleware/authMiddleware");

const app = express();

const PORT = process.env.PORT || 5000;

// ============================================
// 1. CORS CONFIGURATION
// ============================================

const allowedOrigins = [
            "http://localhost:5173",
            "https://creditosfrontend-gamma.vercel.app",
            process.env.FRONTEND_URL
        ].filter(Boolean);
app.use(
    cors({
        origin: allowedOrigins,
        credentials: true
    })
);


app.use(express.json());
app.use(cookieParser());

// ============================================
// 2. AUTHENTICATION ROUTES
// ============================================

app.use("/api/auth", authRoutes);

// ============================================
// 3. PUBLIC ROUTES
// ============================================

app.get("/", (req, res) => {
    res.send("CreditOS Backend is running!");
});

app.get("/api/health", (req, res) => {
    return res.json({
        success: true,
        message: "CreditOS backend is working"
    });
});

// ============================================
// 4. ADMIN-ONLY DATABASE TEST
// ============================================

app.get(
    "/api/db-test",
    requireAuth,
    requireAdmin,
    async (req, res) => {
        try {
            const result = await pool.query(
                "SELECT current_database()"
            );

            return res.json({
                success: true,
                message: "PostgreSQL connected successfully",
                database: result.rows[0].current_database
            });

        } catch (error) {
            console.error(
                "Database connection error:",
                error.message
            );

            return res.status(500).json({
                success: false,
                message: "Database connection failed"
            });
        }
    }
);

// ============================================
// 5. COMMON TALLYCONNECT FETCH FUNCTION
// ============================================

async function fetchTallyReport(endpoint) {
    const baseUrl = process.env.WEBHOOK_BASE_URL;

    if (!baseUrl) {
        const error = new Error(
            "Webhook URL is not configured"
        );
        error.statusCode = 500;
        throw error;
    }

    const response = await fetch(
        `${baseUrl.replace(/\/+$/, "")}/${endpoint}`
    );

    const responseText = await response.text();

    let reportData;

    try {
        reportData = JSON.parse(responseText);
    } catch {
        const error = new Error(
            "TallyConnect returned invalid JSON"
        );
        error.statusCode = 502;
        throw error;
    }

    if (!response.ok || reportData.success === false) {
        const error = new Error(
            `TallyConnect ${endpoint} request failed`
        );
        error.statusCode = 502;
        throw error;
    }

    const reportBody =
        reportData.data?.data ||
        reportData.data ||
        reportData;

    return {
        reportData,
        reportBody
    };
}

// ============================================
// 6. COMMON FIND OR CREATE COMPANY FUNCTION
// ============================================

async function findOrCreateCompany(client, companyName) {
    let companyResult = await client.query(
        `SELECT id
         FROM companies
         WHERE company_name = $1
         LIMIT 1`,
        [companyName]
    );

    if (companyResult.rows.length === 0) {
        companyResult = await client.query(
            `INSERT INTO companies
                (company_name, source)
             VALUES ($1, $2)
             RETURNING id`,
            [companyName, "TallyConnect"]
        );
    }

    return companyResult.rows[0].id;
}

// ============================================
// 7. BALANCE SHEET WEBHOOK
// ADMIN ONLY
// ============================================

app.get(
    "/api/webhook/balance-sheet",
    requireAuth,
    requireAdmin,
    async (req, res) => {
        let client;

        try {
            // Fetch Balance Sheet from TallyConnect

            const {
                reportData,
                reportBody
            } = await fetchTallyReport("balance-sheet");

            const companyName = reportBody.company;
            const asOnDate = reportBody.as_on;

            if (
                !companyName ||
                typeof companyName !== "string"
            ) {
                return res.status(502).json({
                    success: false,
                    message:
                        "Company name not found in TallyConnect response"
                });
            }

            if (!asOnDate) {
                return res.status(502).json({
                    success: false,
                    message:
                        "Balance Sheet date not found"
                });
            }

            // Extract financial figures

            const totalAssets =
                reportBody.total_assets ?? null;

            const totalLiabilities =
                reportBody.total_liabilities ?? null;

            const difference =
                reportBody.difference ?? null;

            const openingProfitLoss =
                reportBody.profit_loss?.opening ?? null;

            const currentPeriodProfitLoss =
                reportBody.profit_loss?.current_period ?? null;

            const totalProfitLoss =
                reportBody.profit_loss?.total ?? null;

            // Start database transaction

            client = await pool.connect();

            await client.query("BEGIN");

            const companyId =
                await findOrCreateCompany(
                    client,
                    companyName
                );

            // Mark previous snapshot as not latest

            await client.query(
                `UPDATE financial_report_snapshots
                 SET is_latest = FALSE
                 WHERE company_id = $1
                   AND report_type = 'BALANCE_SHEET'
                   AND as_on_date = $2
                   AND is_latest = TRUE`,
                [companyId, asOnDate]
            );

            // Mark previous Balance Sheet details

            await client.query(
                `UPDATE balance_sheet bs
                 SET is_latest = FALSE
                 FROM financial_report_snapshots s
                 WHERE bs.snapshot_id = s.id
                   AND s.company_id = $1
                   AND s.report_type = 'BALANCE_SHEET'
                   AND s.as_on_date = $2
                   AND bs.is_latest = TRUE`,
                [companyId, asOnDate]
            );

            // Insert new snapshot

            const snapshotResult = await client.query(
                `INSERT INTO financial_report_snapshots
                    (
                        company_id,
                        report_type,
                        as_on_date,
                        fetched_at,
                        raw_data,
                        is_latest
                    )
                 VALUES
                    ($1, $2, $3,
                     CURRENT_TIMESTAMP, $4::jsonb, TRUE)
                 RETURNING id`,
                [
                    companyId,
                    "BALANCE_SHEET",
                    asOnDate,
                    JSON.stringify(reportData)
                ]
            );

            const snapshotId =
                snapshotResult.rows[0].id;

            // Insert Balance Sheet details

            const balanceSheetResult =
                await client.query(
                    `INSERT INTO balance_sheet
                        (
                            snapshot_id,
                            total_assets,
                            total_liabilities,
                            difference,
                            opening_profit_loss,
                            current_period_profit_loss,
                            total_profit_loss,
                            is_latest
                        )
                     VALUES
                        ($1, $2, $3, $4,
                         $5, $6, $7, TRUE)
                     RETURNING id`,
                    [
                        snapshotId,
                        totalAssets,
                        totalLiabilities,
                        difference,
                        openingProfitLoss,
                        currentPeriodProfitLoss,
                        totalProfitLoss
                    ]
                );

            await client.query("COMMIT");

            return res.json({
                success: true,
                message:
                    "Balance Sheet fetched and saved successfully",
                company_id: companyId,
                snapshot_id: snapshotId,
                balance_sheet_id:
                    balanceSheetResult.rows[0].id,
                data: reportData
            });

        } catch (error) {
            if (client) {
                try {
                    await client.query("ROLLBACK");
                } catch (rollbackError) {
                    console.error(
                        "Rollback error:",
                        rollbackError.message
                    );
                }
            }

            console.error(
                "Balance Sheet error:",
                error.message
            );

            return res
                .status(error.statusCode || 500)
                .json({
                    success: false,
                    message:
                        error.statusCode
                            ? error.message
                            : "Unable to fetch or save Balance Sheet"
                });

        } finally {
            if (client) {
                client.release();
            }
        }
    }
);

// ============================================
// 8. PROFIT & LOSS WEBHOOK
// ADMIN ONLY
// ============================================

app.get(
    "/api/webhook/profit-loss",
    requireAuth,
    requireAdmin,
    async (req, res) => {
        let client;

        try {
            // Fetch Profit & Loss

            const {
                reportData,
                reportBody
            } = await fetchTallyReport("profit-loss");

            const companyName = reportBody.company;
            const fromDate = reportBody.from;
            const toDate = reportBody.to;

            if (!companyName || !fromDate || !toDate) {
                return res.status(502).json({
                    success: false,
                    message:
                        "Company name or report dates are missing"
                });
            }

            const trading =
                reportBody.trading || {};

            const indirect =
                reportBody.indirect || {};

            const values = {
                total_revenue:
                    reportBody.total_revenue ?? 0,

                total_expenses:
                    reportBody.total_expenses ?? 0,

                gross_profit:
                    reportBody.gross_profit ?? 0,

                net_profit:
                    reportBody.net_profit ?? 0,

                opening_stock:
                    trading.opening_stock ?? 0,

                closing_stock:
                    trading.closing_stock ?? 0,

                trading_total_income:
                    trading.total_income ?? 0,

                trading_total_expense:
                    trading.total_expense ?? 0,

                indirect_total_income:
                    indirect.total_income ?? 0,

                indirect_total_expense:
                    indirect.total_expense ?? 0
            };

            // Start transaction

            client = await pool.connect();

            await client.query("BEGIN");

            const companyId =
                await findOrCreateCompany(
                    client,
                    companyName
                );

            // Mark previous snapshots

            await client.query(
                `UPDATE financial_report_snapshots
                 SET is_latest = FALSE
                 WHERE company_id = $1
                   AND report_type = 'PROFIT_LOSS'
                   AND as_on_date = $2
                   AND is_latest = TRUE`,
                [companyId, toDate]
            );

            // Mark previous P&L details

            await client.query(
                `UPDATE profit_loss pl
                 SET is_latest = FALSE
                 FROM financial_report_snapshots s
                 WHERE pl.snapshot_id = s.id
                   AND s.company_id = $1
                   AND s.report_type = 'PROFIT_LOSS'
                   AND s.as_on_date = $2`,
                [companyId, toDate]
            );

            // Insert snapshot

            const snapshotResult = await client.query(
                `INSERT INTO financial_report_snapshots
                    (
                        company_id,
                        report_type,
                        from_date,
                        to_date,
                        as_on_date,
                        fetched_at,
                        raw_data,
                        status,
                        is_latest
                    )
                 VALUES
                    ($1, $2, $3, $4, $5,
                     CURRENT_TIMESTAMP,
                     $6::jsonb, $7, TRUE)
                 RETURNING id`,
                [
                    companyId,
                    "PROFIT_LOSS",
                    fromDate,
                    toDate,
                    toDate,
                    JSON.stringify(reportData),
                    "SUCCESS"
                ]
            );

            const snapshotId =
                snapshotResult.rows[0].id;

            // Insert financial details

            const profitLossResult =
                await client.query(
                    `INSERT INTO profit_loss
                        (
                            snapshot_id,
                            total_revenue,
                            total_expenses,
                            gross_profit,
                            net_profit,
                            opening_stock,
                            closing_stock,
                            trading_total_income,
                            trading_total_expense,
                            indirect_total_income,
                            indirect_total_expense,
                            is_latest
                        )
                     VALUES
                        ($1, $2, $3, $4, $5, $6,
                         $7, $8, $9, $10, $11, TRUE)
                     RETURNING id`,
                    [
                        snapshotId,
                        values.total_revenue,
                        values.total_expenses,
                        values.gross_profit,
                        values.net_profit,
                        values.opening_stock,
                        values.closing_stock,
                        values.trading_total_income,
                        values.trading_total_expense,
                        values.indirect_total_income,
                        values.indirect_total_expense
                    ]
                );

            await client.query("COMMIT");

            return res.json({
                success: true,
                message:
                    "Profit & Loss fetched and saved successfully",
                company_id: companyId,
                snapshot_id: snapshotId,
                profit_loss_id:
                    profitLossResult.rows[0].id,
                data: reportData
            });

        } catch (error) {
            if (client) {
                try {
                    await client.query("ROLLBACK");
                } catch (rollbackError) {
                    console.error(
                        "Rollback error:",
                        rollbackError.message
                    );
                }
            }

            console.error(
                "Profit & Loss error:",
                error.message
            );

            return res
                .status(error.statusCode || 500)
                .json({
                    success: false,
                    message:
                        error.statusCode
                            ? error.message
                            : "Unable to fetch and save Profit & Loss"
                });

        } finally {
            if (client) {
                client.release();
            }
        }
    }
);

// ============================================
// 9. CASH FLOW WEBHOOK
// ADMIN ONLY
// ============================================

app.get(
    "/api/webhook/cash-flow",
    requireAuth,
    requireAdmin,
    async (req, res) => {
        let client;

        try {
            // Fetch Cash Flow

            const {
                reportData,
                reportBody
            } = await fetchTallyReport("cash-flow");

            const companyName = reportBody.company;
            const fromDate = reportBody.from;
            const toDate = reportBody.to;

            if (!companyName || !fromDate || !toDate) {
                return res.status(502).json({
                    success: false,
                    message:
                        "Company name or report dates are missing"
                });
            }

            const values = {
                opening_balance:
                    reportBody.opening ?? 0,

                total_inflow:
                    reportBody.inflow ?? 0,

                total_outflow:
                    reportBody.outflow ?? 0,

                net_cash_flow:
                    reportBody.net ?? 0,

                closing_balance:
                    reportBody.closing ?? 0,

                not_in_flow:
                    reportBody.not_in_flow ?? 0,

                cash_ledgers:
                    reportBody.cash_ledgers ?? 0
            };

            const monthlyData =
                reportBody.months || [];

            if (!Array.isArray(monthlyData)) {
                return res.status(502).json({
                    success: false,
                    message:
                        "Invalid monthly Cash Flow data"
                });
            }

            // Start transaction

            client = await pool.connect();

            await client.query("BEGIN");

            const companyId =
                await findOrCreateCompany(
                    client,
                    companyName
                );

            // Mark previous monthly records

            await client.query(
                `UPDATE cash_flow_months cfm
                 SET is_latest = FALSE
                 FROM financial_report_snapshots s
                 WHERE cfm.snapshot_id = s.id
                   AND s.company_id = $1
                   AND s.report_type = 'CASH_FLOW'
                   AND s.is_latest = TRUE`,
                [companyId]
            );

            // Mark previous Cash Flow details

            await client.query(
                `UPDATE cash_flow cf
                 SET is_latest = FALSE
                 FROM financial_report_snapshots s
                 WHERE cf.snapshot_id = s.id
                   AND s.company_id = $1
                   AND s.report_type = 'CASH_FLOW'
                   AND s.is_latest = TRUE`,
                [companyId]
            );

            // Mark previous snapshots

            await client.query(
                `UPDATE financial_report_snapshots
                 SET is_latest = FALSE
                 WHERE company_id = $1
                   AND report_type = 'CASH_FLOW'
                   AND is_latest = TRUE`,
                [companyId]
            );

            // Insert new snapshot

            const snapshotResult = await client.query(
                `INSERT INTO financial_report_snapshots
                    (
                        company_id,
                        report_type,
                        from_date,
                        to_date,
                        as_on_date,
                        fetched_at,
                        raw_data,
                        status,
                        is_latest
                    )
                 VALUES
                    ($1, $2, $3, $4, $5,
                     CURRENT_TIMESTAMP,
                     $6::jsonb, $7, TRUE)
                 RETURNING id`,
                [
                    companyId,
                    "CASH_FLOW",
                    fromDate,
                    toDate,
                    toDate,
                    JSON.stringify(reportData),
                    "SUCCESS"
                ]
            );

            const snapshotId =
                snapshotResult.rows[0].id;

            // Insert Cash Flow details

            const cashFlowResult =
                await client.query(
                    `INSERT INTO cash_flow
                        (
                            snapshot_id,
                            opening_balance,
                            total_inflow,
                            total_outflow,
                            net_cash_flow,
                            closing_balance,
                            not_in_flow,
                            cash_ledgers,
                            is_latest
                        )
                     VALUES
                        ($1, $2, $3, $4, $5,
                         $6, $7, $8, TRUE)
                     RETURNING id`,
                    [
                        snapshotId,
                        values.opening_balance,
                        values.total_inflow,
                        values.total_outflow,
                        values.net_cash_flow,
                        values.closing_balance,
                        values.not_in_flow,
                        values.cash_ledgers
                    ]
                );

            // Insert monthly Cash Flow records

            for (const item of monthlyData) {
                await client.query(
                    `INSERT INTO cash_flow_months
                        (
                            snapshot_id,
                            month,
                            inflow,
                            outflow,
                            net_amount,
                            is_latest
                        )
                     VALUES
                        ($1, $2, $3, $4, $5, TRUE)`,
                    [
                        snapshotId,
                        `${item.month}-01`,
                        item.inflow ?? 0,
                        item.outflow ?? 0,
                        item.net ?? 0
                    ]
                );
            }

            await client.query("COMMIT");

            return res.json({
                success: true,
                message:
                    "Cash Flow fetched and saved successfully",
                company_id: companyId,
                snapshot_id: snapshotId,
                cash_flow_id:
                    cashFlowResult.rows[0].id,
                monthly_records_saved:
                    monthlyData.length,
                data: reportData
            });

        } catch (error) {
            if (client) {
                try {
                    await client.query("ROLLBACK");
                } catch (rollbackError) {
                    console.error(
                        "Rollback error:",
                        rollbackError.message
                    );
                }
            }

            console.error(
                "Cash Flow error:",
                error.message
            );

            return res
                .status(error.statusCode || 500)
                .json({
                    success: false,
                    message:
                        error.statusCode
                            ? error.message
                            : "Unable to fetch and save Cash Flow"
                });

        } finally {
            if (client) {
                client.release();
            }
        }
    }
);

// ============================================
// 10. GET AVAILABLE COMPANIES
// LOGIN REQUIRED
// ============================================

app.get(
    "/api/companies",
    requireAuth,
    async (req, res) => {
        try {
            const result = await pool.query(
                `SELECT id, company_name
                 FROM companies
                 ORDER BY company_name ASC`
            );

            return res.status(200).json({
                success: true,
                total: result.rows.length,
                companies: result.rows
            });

        } catch (error) {
            console.error(
                "Companies fetch error:",
                error.message
            );

            return res.status(500).json({
                success: false,
                message:
                    "Unable to retrieve companies"
            });
        }
    }
);

// ============================================
// 11. COMMON FINANCIAL REPORT FUNCTION
// ============================================

async function getLatestFinancialReport(
    req,
    res,
    reportType
) {
    try {
        const companyId =
            Number(req.query.company_id);

        if (
            !Number.isInteger(companyId) ||
            companyId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Valid company_id is required"
            });
        }

        const result = await pool.query(
            `SELECT
                id AS snapshot_id,
                company_id,
                report_type,
                from_date,
                to_date,
                as_on_date,
                fetched_at,
                raw_data
             FROM financial_report_snapshots
             WHERE company_id = $1
               AND report_type = $2
             ORDER BY fetched_at DESC, id DESC
             LIMIT 1`,
            [companyId, reportType]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message:
                    "No financial report found for this company"
            });
        }

        const report = result.rows[0];

        return res.json({
            success: true,
            message:
                "Financial report retrieved successfully",

            company_id:
                report.company_id,

            snapshot_id:
                report.snapshot_id,

            report_type:
                report.report_type,

            from_date:
                report.from_date,

            to_date:
                report.to_date,

            as_on_date:
                report.as_on_date,

            fetched_at:
                report.fetched_at,

            data:
                report.raw_data
        });

    } catch (error) {
        console.error(
            `${reportType} read error:`,
            error.message
        );

        return res.status(500).json({
            success: false,
            message:
                "Unable to retrieve financial report"
        });
    }
}

// ============================================
// 12. BALANCE SHEET REPORT
// LOGIN REQUIRED
// ============================================

app.get(
    "/api/financial/balance-sheet",
    requireAuth,
    (req, res) => {
        return getLatestFinancialReport(
            req,
            res,
            "BALANCE_SHEET"
        );
    }
);

// ============================================
// 13. PROFIT & LOSS REPORT
// LOGIN REQUIRED
// ============================================

app.get(
    "/api/financial/profit-loss",
    requireAuth,
    (req, res) => {
        return getLatestFinancialReport(
            req,
            res,
            "PROFIT_LOSS"
        );
    }
);

// ============================================
// 14. CASH FLOW REPORT
// LOGIN REQUIRED
// ============================================

app.get(
    "/api/financial/cash-flow",
    requireAuth,
    (req, res) => {
        return getLatestFinancialReport(
            req,
            res,
            "CASH_FLOW"
        );
    }
);

// ============================================
// 15. START SERVER
// ============================================

app.listen(PORT, () => {
    console.log(
        `CreditOS backend running on port ${PORT}`
    );
});