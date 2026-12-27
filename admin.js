const { Sequelize } = require("sequelize");
const path = require("path");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

const sequelize = new Sequelize({
  dialect: "sqlite",
  storage: path.join(__dirname, "accounts.db"),
  logging: false,
});

async function ensureSchema() {
  await sequelize.authenticate();

  const [columns] = await sequelize.query("PRAGMA table_info('user')");
  const hasRole = columns.some((column) => column.name === "role");

  if (!hasRole) {
    await sequelize.query(
      "ALTER TABLE user ADD COLUMN role TEXT NOT NULL DEFAULT 'user'",
    );
  }
}

const User = sequelize.define(
  "User",
  {
    id: {
      type: Sequelize.STRING,
      primaryKey: true,
      defaultValue: () => crypto.randomBytes(16).toString("hex"),
    },
    name: {
      type: Sequelize.STRING,
      allowNull: false,
    },
    email: {
      type: Sequelize.STRING,
      allowNull: false,
      unique: true,
    },
    emailVerified: {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    image: {
      type: Sequelize.STRING,
    },
    role: {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: "user",
    },
    password: {
      type: Sequelize.VIRTUAL,
    },
    createdAt: {
      type: Sequelize.STRING,
      allowNull: false,
    },
    updatedAt: {
      type: Sequelize.STRING,
      allowNull: false,
    },
  },
  {
    tableName: "user",
    timestamps: false,
    hooks: {
      beforeValidate(user) {
        const now = new Date().toISOString();
        if (!user.createdAt) {
          user.createdAt = now;
        }
        user.updatedAt = now;
      },
      async beforeDestroy(user) {
        await sequelize.query("DELETE FROM session WHERE userId = :userId", {
          replacements: { userId: user.id },
        });
        await sequelize.query("DELETE FROM account WHERE userId = :userId", {
          replacements: { userId: user.id },
        });
      },
    },
  },
);

User.addHook("beforeBulkDestroy", async (options) => {
  const users = await User.findAll({
    where: options.where,
    attributes: ["id"],
  });

  for (const user of users) {
    await sequelize.query("DELETE FROM session WHERE userId = :userId", {
      replacements: { userId: user.id },
    });
    await sequelize.query("DELETE FROM account WHERE userId = :userId", {
      replacements: { userId: user.id },
    });
  }
});

async function createCredentialAccount(userId, passwordHash) {
  const now = new Date().toISOString();
  await sequelize.query(
    `INSERT INTO account (id, accountId, providerId, userId, password, createdAt, updatedAt)
     VALUES (:id, :accountId, 'credential', :userId, :password, :createdAt, :updatedAt)`,
    {
      replacements: {
        id: crypto.randomBytes(16).toString("hex"),
        accountId: userId,
        userId,
        password: passwordHash,
        createdAt: now,
        updatedAt: now,
      },
    },
  );
}

async function setupAdmin(app) {
  const AdminJS = (await import("adminjs")).default;
  const AdminJSExpress = (await import("@adminjs/express")).default;
  const Adapter = await import("@adminjs/sequelize");
  const { ValidationError } = await import("adminjs");
  const { hashPassword } = await import("better-auth/crypto");

  AdminJS.registerAdapter({
    Database: Adapter.Database,
    Resource: Adapter.Resource,
  });

  await ensureSchema();

  const admin = new AdminJS({
    rootPath: "/admin",

    resources: [
      {
        resource: User,
        options: {
          navigation: {
            name: "Users",
            icon: "User",
          },

          listProperties: [
            "name",
            "email",
            "role",
            "emailVerified",
            "createdAt",
          ],
          editProperties: [
            "name",
            "email",
            "role",
            "emailVerified",
            "password",
          ],
          showProperties: [
            "id",
            "name",
            "email",
            "role",
            "emailVerified",
            "createdAt",
            "updatedAt",
          ],

          properties: {
            id: {
              isVisible: {
                list: false,
                show: true,
                edit: false,
                new: false,
                filter: false,
              },
            },
            image: {
              isVisible: false,
            },
            password: {
              type: "password",
              isVisible: {
                list: false,
                show: false,
                edit: true,
                new: true,
                filter: false,
              },
            },
            role: {
              availableValues: [
                { value: "user", label: "User" },
                { value: "admin", label: "Admin" },
              ],
            },
            createdAt: {
              isVisible: {
                list: true,
                show: true,
                edit: false,
                new: false,
                filter: false,
              },
            },
            updatedAt: {
              isVisible: {
                list: false,
                show: true,
                edit: false,
                new: false,
                filter: false,
              },
            },
          },

          actions: {
            new: {
              before: async (request) => {
                const payload = { ...request.payload };

                const name = (payload.name || "").trim();
                const email = (payload.email || "").trim().toLowerCase();
                const password = payload.password || "";

                const errors = {};
                if (!name) {
                  errors.name = { message: "Name is required" };
                }
                if (!email) {
                  errors.email = { message: "Email is required" };
                }
                if (!password) {
                  errors.password = { message: "Password is required" };
                } else if (password.length < 8) {
                  errors.password = {
                    message: "Password must be at least 8 characters",
                  };
                }

                if (Object.keys(errors).length > 0) {
                  throw new ValidationError(errors);
                }

                const existing = await User.findOne({ where: { email } });
                if (existing) {
                  throw new ValidationError({
                    email: { message: "A user with this email already exists" },
                  });
                }

                request.payload = {
                  ...payload,
                  name,
                  email,
                  role: payload.role || "user",
                  password: await hashPassword(password),
                };

                return request;
              },
              after: async (response, request) => {
                const user = await User.findOne({
                  where: { email: request.payload.email },
                });

                if (user) {
                  await createCredentialAccount(
                    user.id,
                    request.payload.password,
                  );
                }

                if (response?.record?.params) {
                  delete response.record.params.password;
                }

                return response;
              },
            },

            edit: {
              before: async (request) => {
                const payload = { ...request.payload };
                const errors = {};

                if (typeof payload.name === "string") {
                  payload.name = payload.name.trim();
                  if (!payload.name) {
                    errors.name = { message: "Name is required" };
                  }
                }

                if (typeof payload.email === "string") {
                  payload.email = payload.email.trim().toLowerCase();
                  if (!payload.email) {
                    errors.email = { message: "Email is required" };
                  } else {
                    const existing = await User.findOne({
                      where: { email: payload.email },
                    });
                    const currentId = request.params.recordId;
                    if (existing && existing.id !== currentId) {
                      errors.email = {
                        message: "A user with this email already exists",
                      };
                    }
                  }
                }

                if (payload.password) {
                  if (payload.password.length < 8) {
                    errors.password = {
                      message: "Password must be at least 8 characters",
                    };
                  } else {
                    payload.password = await hashPassword(payload.password);
                  }
                } else {
                  delete payload.password;
                }

                if (Object.keys(errors).length > 0) {
                  throw new ValidationError(errors);
                }

                request.payload = payload;

                return request;
              },
              after: async (response, request) => {
                const userId = request.params.recordId;

                await sequelize.query(
                  "UPDATE user SET updatedAt = :now WHERE id = :id",
                  {
                    replacements: {
                      now: new Date().toISOString(),
                      id: userId,
                    },
                  },
                );

                if (request.payload.password) {
                  const [accounts] = await sequelize.query(
                    "SELECT id FROM account WHERE userId = :userId AND providerId = 'credential'",
                    { replacements: { userId } },
                  );

                  if (accounts.length > 0) {
                    await sequelize.query(
                      "UPDATE account SET password = :password, updatedAt = :now WHERE id = :id",
                      {
                        replacements: {
                          password: request.payload.password,
                          now: new Date().toISOString(),
                          id: accounts[0].id,
                        },
                      },
                    );
                  } else {
                    await createCredentialAccount(
                      userId,
                      request.payload.password,
                    );
                  }
                }

                if (response?.record?.params) {
                  delete response.record.params.password;
                }

                return response;
              },
            },

            delete: {
              after: async (response, request) => {
                const userId = request.params.recordId;

                await sequelize.query(
                  "DELETE FROM session WHERE userId = :userId",
                  { replacements: { userId } },
                );
                await sequelize.query(
                  "DELETE FROM account WHERE userId = :userId",
                  { replacements: { userId } },
                );

                return response;
              },
            },
          },
        },
      },
    ],

    branding: {
      companyName: "Accounts Admin",
    },
  });

  if (process.env.NODE_ENV !== "production") {
    admin.watch();
  }

  const router = AdminJSExpress.buildAuthenticatedRouter(
    admin,
    {
      cookieName: "adminjs",
      cookiePassword: process.env.ADMIN_COOKIE_PASSWORD,

      authenticate: async (email, password) => {
        if (email !== process.env.ADMIN_EMAIL) {
          return null;
        }

        const valid = await bcrypt.compare(
          password,
          process.env.ADMIN_PASSWORD_HASH,
        );

        return valid ? { email } : null;
      },
    },
    null,
    {
      secret: process.env.SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
    },
  );

  app.use(admin.options.rootPath, router);

  console.log("AdminJS initialized");
}

module.exports = setupAdmin;
