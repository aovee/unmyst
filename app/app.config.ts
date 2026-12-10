export default defineAppConfig({
  ui: {
    colors: {
      primary: 'teal',
      neutral: 'neutral'
    },
    card: {
      slots: {
        root: 'rounded-xl'
      },
      variants: {
        variant: {
          outline: {
            root: 'bg-default'
          }
        }
      }
    },
    dashboardPanel: {
      slots: {
        body: 'pb-28 sm:px-8 lg:pb-12'
      }
    },
    navigationMenu: {
      variants: {
        active: {
          false: {
            link: 'text-toned hover:bg-muted'
          }
        }
      },
      compoundVariants: [
        {
          color: 'primary',
          variant: 'pill',
          active: true,
          class: {
            link: 'before:bg-primary-50 text-primary-800 dark:before:bg-primary-900 dark:text-primary-100 font-semibold',
            linkLeadingIcon:
              'text-inverted group-data-[state=open]:text-inverted dark:text-primary dark:group-data-[state=open]:text-primary'
          }
        }
      ]
    },
    input: {
      defaultVariants: {
        variant: 'subtle'
      }
    },
    select: {
      defaultVariants: {
        variant: 'subtle'
      }
    },
    textarea: {
      defaultVariants: {
        variant: 'subtle'
      }
    },
    selectMenu: {
      defaultVariants: {
        variant: 'subtle'
      }
    },
    inputMenu: {
      defaultVariants: {
        variant: 'subtle'
      }
    },
    inputNumber: {
      defaultVariants: {
        variant: 'subtle'
      }
    },
    inputTags: {
      defaultVariants: {
        variant: 'subtle'
      }
    },
    inputDate: {
      defaultVariants: {
        variant: 'subtle'
      }
    },
    inputTime: {
      defaultVariants: {
        variant: 'subtle'
      }
    },
    pinInput: {
      defaultVariants: {
        variant: 'subtle'
      }
    }
  }
})
